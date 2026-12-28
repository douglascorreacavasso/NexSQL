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

def self_test(servidor):
    import json
    from urllib.request import urlopen, Request
    from urllib.error import HTTPError
    server=ThreadingHTTPServer(('127.0.0.1',0),servidor.Handler)
    worker=threading.Thread(target=server.serve_forever,daemon=True);worker.start()
    origin=f'http://127.0.0.1:{server.server_port}'
    try:
        with urlopen(origin+'/',timeout=10) as r:
            if r.status!=200 or len(r.read())<500:raise RuntimeError('Interface ausente')
        with urlopen(origin+'/api/token',timeout=10) as r:
            token=json.load(r)['token']
        req=Request(origin+'/api/query',data=b'{"sql":"SELECT 1"}',headers={'X-SQLP-Token':token,'Content-Type':'application/json','Origin':origin})
        try:
            with urlopen(req,timeout=10):raise RuntimeError('Rota profissional indevidamente habilitada')
        except HTTPError as exc:
            if exc.code not in (400,403,404):raise
        cain_ok=None;neural_ok=None
        if os.environ.get('NEXSQL_CAIN_QA')=='1':
            def post(route,p):
                req=Request(origin+route,data=json.dumps(p).encode(),headers={'X-SQLP-Token':token,'Content-Type':'application/json','Origin':origin})
                with urlopen(req,timeout=20) as resp:return json.load(resp)
            import secrets
            n=10000+secrets.randbelow(1000000)
            x=post('/api/cain/design',{'table':'fixture_'+secrets.token_hex(6),'column':'k','dialect':'sqlite','reason':'mismatch','descriptors':[.3,.25,.25,.5,.01,.25,1,.08]})
            if x['status']!='proposed' or len(x['alternatives'])!=3:raise RuntimeError('CAIN frozen recusou desenho')
            y=post('/api/cain/feedback',{'receipt':x['alternatives'][0]['receipt'],'ok':True})
            if y['status']!='recorded':raise RuntimeError('Feedback CAIN frozen não gravado')
            cain_ok=True
            exact={'total_rows':n+3,'null_rows':1,'distinct_keys':n,'duplicate_rows':2}
            evidence=[{'receipt':a['receipt'],'counts':{k:exact[k] for k in ['total_rows',*a['metrics']]}} for a in x['alternatives']]
            result=post('/api/cain/validate-manual',{'batch':x['batch'],'same_snapshot':True,'results':evidence})
            neural_ok=result['consistent'] and result['neural']['status']=='cold_start'
            if not neural_ok:raise RuntimeError('CAIN neural cold-start não comprovado no EXE')
        report=pathlib.Path(os.environ['SQLP_DATA_DIR'])/'installer-self-test.json'
        report.parent.mkdir(parents=True,exist_ok=True)
        report.write_text(json.dumps({'ok':True,'interface':True,'professional_query_blocked':True,'cain24_manual_only':cain_ok,'cain24_neural_cold_start':neural_ok}),encoding='utf-8')
        return 0
    finally:
        server.shutdown();server.server_close();worker.join(timeout=5)

def main():
    configure_windows()
    import servidor
    if '--self-test' in sys.argv:
        return self_test(servidor)
    import webview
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
