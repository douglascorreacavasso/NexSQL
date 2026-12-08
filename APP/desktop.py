"""NexSQL desktop: servidor interno e janela Windows com identidade visual original."""
from __future__ import annotations
import ctypes, os, pathlib, sys, threading, traceback
from http.server import ThreadingHTTPServer
APP=pathlib.Path(__file__).resolve().parent
if getattr(sys,"frozen",False):
    os.environ.setdefault("SQLP_DATA_DIR",str(pathlib.Path(os.environ.get("LOCALAPPDATA",str(pathlib.Path.home()))) / "NexSQL" / "dados"))
APP_ID='Douglas.NexSQL.App'
ICON=APP/'web'/'NexSQL.ico'

def configure_windows():
    if os.name=='nt':
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(APP_ID)

def set_native_icon(window):
    if os.name!='nt': return
    # The WinForms native object is available after the shown event.
    try:
        from System.Drawing import Icon
        from System import Action
        native=window.native
        def apply():
            native.Icon=Icon(str(ICON))
            native.ShowIcon=True
            native.ShowInTaskbar=True
        if native.InvokeRequired: native.Invoke(Action(apply))
        else: apply()
    except Exception:
        # Native HWND fallback: set both large and small window icons.
        from ctypes import wintypes
        u=ctypes.windll.user32
        u.FindWindowW.argtypes=[wintypes.LPCWSTR,wintypes.LPCWSTR]; u.FindWindowW.restype=wintypes.HWND
        u.LoadImageW.argtypes=[wintypes.HINSTANCE,wintypes.LPCWSTR,wintypes.UINT,ctypes.c_int,ctypes.c_int,wintypes.UINT]; u.LoadImageW.restype=wintypes.HANDLE
        u.SendMessageW.argtypes=[wintypes.HWND,wintypes.UINT,wintypes.WPARAM,wintypes.LPARAM]; u.SendMessageW.restype=ctypes.c_ssize_t
        hwnd=u.FindWindowW(None,'NexSQL')
        if hwnd:
            for kind,size in [(0,16),(1,32)]:
                handle=u.LoadImageW(None,str(ICON),1,size,size,0x10)
                if handle: u.SendMessageW(hwnd,0x80,kind,handle)

def main():
    configure_windows()
    import webview
    import servidor
    server=ThreadingHTTPServer(('127.0.0.1',0),servidor.Handler)
    worker=threading.Thread(target=server.serve_forever,daemon=True)
    worker.start()
    try:
        window=webview.create_window('NexSQL',f'http://127.0.0.1:{server.server_port}/',width=1520,height=960,min_size=(900,650),text_select=True,resizable=True,confirm_close=True,background_color='#0B1020')
        window.events.shown += lambda: set_native_icon(window)
        webview.start(gui='edgechromium' if os.name=='nt' else None,debug=False,icon=str(ICON))
    finally:
        server.shutdown(); server.server_close(); worker.join(timeout=5)
    return 0
if __name__=='__main__':
    try: sys.exit(main())
    except Exception:
        traceback.print_exc(); sys.exit(1)
