# coding: utf-8
"""Web 和 CLI 的抢票任务。默认演练，实机选票后交由用户下单。"""

from __future__ import annotations

import threading
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional

from .live_ticket import run_live, validate, Handoff
from .config_manager import load_config, resolve_ticket_params
from .log_store import LogStore, store as global_store


LogCallback = Callable[[str, str], None]
ProgressCallback = Callable[[int, str], None]


@dataclass
class FlowStep:
    progress: int
    level: str
    message: str
    delay: float = 0.45
    phase: str = ""


@dataclass
class TaskHandle:
    task_id: str
    task_type: str
    thread: Optional[threading.Thread] = None
    stop_event: threading.Event = field(default_factory=threading.Event)


class TaskRunner:
    """统一任务调度：抢票 / 依赖安装。"""

    def __init__(self, log_store: Optional[LogStore] = None) -> None:
        self.store = log_store or global_store
        self._lock = threading.RLock()
        self._current: Optional[TaskHandle] = None

    # ------------------------------------------------------------------
    # public API
    # ------------------------------------------------------------------
    def is_busy(self) -> bool:
        with self._lock:
            handle = self._current
            return bool(handle and handle.thread and handle.thread.is_alive())

    def get_status(self, offset: int = 0) -> Dict[str, Any]:
        snap = self.store.snapshot(offset)
        snap["busy"] = self.is_busy()
        return snap

    def stop(self) -> Dict[str, Any]:
        with self._lock:
            handle = self._current
            if not handle or not handle.thread or not handle.thread.is_alive():
                self.store.set_status("stopped", "当前没有运行中的任务", progress=self.store.progress)
                self.store.add_log("SYSTEM", "收到停止指令，但当前没有运行中的任务")
                return {"status": "idle", "message": "no running task"}

            handle.stop_event.set()
            self.store.add_log("SYSTEM", "收到停止指令，正在安全终止任务...")
            self.store.set_status("stopped", "任务停止中")
            return {"status": "stopping", "task_id": handle.task_id}

    def start_ticket(self, config: Optional[Dict[str, Any]] = None, dry_run: bool = True) -> Dict[str, Any]:
        if type(dry_run) is not bool:
            return {"status":"error", "code":"invalid_mode", "message":"dry_run 必须是布尔值"}
        cfg = config if config is not None else load_config()
        try:
            params = resolve_ticket_params(cfg)
            if not dry_run:
                validate(params)
        except (ValueError, TypeError, AttributeError, OverflowError) as exc:
            return {"status":"error", "code":"invalid_ticket", "message":str(exc)}
        if not params.get("event_url"):
            return {"status": "error", "message": "目标演出链接为空", "code": "missing_event_url"}

        task_id = f"ticket_{uuid.uuid4().hex[:10]}"
        stop_event = threading.Event()
        thread = threading.Thread(
            target=self._run_ticket_flow,
            args=(task_id, params, dry_run, stop_event),
            name=task_id,
            daemon=True,
        )
        handle = TaskHandle(task_id=task_id, task_type="ticket", thread=thread, stop_event=stop_event)
        with self._lock:
            if self.is_busy():
                return {"status":"error", "message":"已有任务在运行", "code":"busy"}
            self._current = handle
            self.store.reset(task_type="ticket", task_id=task_id)
            thread.start()
        return {"status": "started", "task_id": task_id, "dry_run": dry_run}

    def start_dependency_install(self, packages: Optional[List[str]] = None) -> Dict[str, Any]:
        if self.is_busy():
            return {"status": "error", "message": "已有任务在运行", "code": "busy"}

        pkgs = [p.strip() for p in (packages or []) if p and str(p).strip()]
        if not pkgs:
            # 回退到配置中的依赖列表
            cfg = load_config()
            pkgs = list((cfg.get("dependencies") or {}).get("packages") or [])
        if not pkgs:
            return {"status": "error", "message": "依赖清单为空", "code": "empty_packages"}

        task_id = f"deps_{uuid.uuid4().hex[:10]}"
        stop_event = threading.Event()
        thread = threading.Thread(
            target=self._run_dependency_flow,
            args=(task_id, pkgs, stop_event),
            name=task_id,
            daemon=True,
        )
        handle = TaskHandle(task_id=task_id, task_type="dependency", thread=thread, stop_event=stop_event)
        with self._lock:
            if self.is_busy():
                return {"status":"error", "message":"已有任务在运行", "code":"busy"}
            self._current = handle
            self.store.reset(task_type="dependency", task_id=task_id)
            thread.start()
        return {"status": "started", "task_id": task_id, "packages": pkgs}

    # ------------------------------------------------------------------
    # internal helpers
    # ------------------------------------------------------------------
    def _log(self, level: str, message: str) -> None:
        self.store.add_log(level, message)
        print(f"[{time.strftime('%H:%M:%S')}] [{level}] {message}")

    def _progress(self, value: int, message: str = "") -> None:
        self.store.set_progress(value, message or None)

    def _stopped(self, stop_event: threading.Event) -> bool:
        return stop_event.is_set()

    def _sleep(self, seconds: float, stop_event: threading.Event) -> bool:
        """可中断 sleep；返回 True 表示应停止。"""
        end = time.time() + max(0.0, seconds)
        while time.time() < end:
            if stop_event.is_set():
                return True
            time.sleep(min(0.05, end - time.time()))
        return stop_event.is_set()

    def _finish_stopped(self) -> None:
        self._log("SYSTEM", "任务已安全停止，资源已释放")
        self.store.set_status("stopped", "任务已停止")

    def _finish_error(self, err: Exception) -> None:
        self._log("ERROR", f"任务异常终止: {err}")
        self.store.set_status("error", str(err))

    def _finish_completed(self, message: str = "任务完成") -> None:
        self._progress(100, message)
        self.store.set_status("completed", message, progress=100)

    # ------------------------------------------------------------------
    # ticket flow
    # ------------------------------------------------------------------
    def _build_ticket_steps(self, params: Dict[str, Any]) -> List[FlowStep]:
        count = params["tickets"]
        return [
            FlowStep(10, "SYSTEM", "本地演练开始，不登录、不访问票务平台、不生成订单"),
            FlowStep(30, "INFO", f"计划人数 {count}，请核对公告中的每单限购数量"),
            FlowStep(55, "INFO", f"场次偏好序号 {params['session_priorities']}，请以官方场次为准"),
            FlowStep(75, "INFO", f"票档顺序 {params['ticket_prices'] or params['price_range']}，预算 {params['budget'] or '未设置'}"),
            FlowStep(90, "INFO", "练习核对开票时间和实名规则"),
        ]

    def _run_ticket_flow(
        self, task_id: str, params: Dict[str, Any], dry_run: bool, stop_event: threading.Event
    ) -> None:
        try:
            if not dry_run:
                def report(percent, msg):
                    self._log("INFO", msg)
                    self._progress(percent, msg)
                message = run_live(params, stop_event, report)
                if stop_event.is_set():
                    return self._finish_stopped()
                self._log("SYSTEM", message)
                return self._finish_completed(message)
            for step in self._build_ticket_steps(params):
                if self._stopped(stop_event):
                    self._finish_stopped()
                    return
                self._progress(step.progress, step.message)
                self._log(step.level, step.message)
                if self._sleep(step.delay, stop_event):
                    self._finish_stopped()
                    return
            self._finish_completed("演练完成，未生成订单")
            self._log("SYSTEM", f"演练 {task_id} 已完成，未生成订单")
        except InterruptedError:
            self._finish_stopped()
        except Handoff as exc:
            self._log("WARNING", str(exc))
            self.store.set_status("stopped", str(exc))
        except Exception as exc:
            self._finish_error(exc)

    def _run_dependency_flow(
        self,
        task_id: str,
        packages: List[str],
        stop_event: threading.Event,
    ) -> None:
        try:
            from .mock_dependency_manager import build_mock_steps

            self._log("SYSTEM", f"依赖部署任务 {task_id} 启动，共 {len(packages)} 个包")
            steps = build_mock_steps(packages)
            total = max(1, len(steps))

            for idx, step in enumerate(steps, start=1):
                if self._stopped(stop_event):
                    self._finish_stopped()
                    return
                self._log(step.dependency, step.detail)
                self._progress(min(99, int(idx / total * 100)), step.detail)
                if self._sleep(0.04, stop_event):
                    self._finish_stopped()
                    return

            self._log("SYSTEM", "模拟依赖检查结束，未安装软件。")
            self._finish_completed("依赖演练完成，未安装软件")
        except Exception as exc:  # noqa: BLE001
            self._finish_error(exc)


# 模块级默认 runner
runner = TaskRunner()
