"""Inicializador local do NexSQL. Cria ambiente próprio e abre o aplicativo desktop."""
import argparse, datetime, os, pathlib, shutil, subprocess, sys, venv
APP = pathlib.Path(__file__).resolve().parent
HOME = pathlib.Path(os.environ.get("LOCALAPPDATA", str(pathlib.Path.home()/".local"/"share"))) / "NexSQL"
OPTIONAL = ["pywebview>=5,<6"]


def log(msg: str) -> None:
    HOME.mkdir(parents=True, exist_ok=True)
    print(msg, flush=True)
    with (HOME / "instalacao.log").open("a", encoding="utf-8") as f:
        f.write(f"{datetime.datetime.now().isoformat()} {msg}\n")


def valid(p: pathlib.Path) -> bool:
    try:
        return subprocess.run([str(p), "-c", "import sys,sqlite3,ssl,venv; assert (3,11)<=sys.version_info[:2]<(4,0)"], capture_output=True, timeout=20).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def ensure_optional(python: pathlib.Path) -> None:
    try:
        subprocess.run([str(python), "-c", "import webview"], cwd=APP, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return
    except subprocess.CalledProcessError:
        pass
    log("Instalando dependência de interface local (pywebview)...")
    try:
        subprocess.run([str(python), "-m", "pip", "install", *OPTIONAL], cwd=APP, check=True)
    except Exception as exc:
        log(f"Aviso: pywebview não foi instalado automaticamente ({exc}).")
        raise RuntimeError("Não foi possível instalar a interface local do NexSQL. Verifique internet e tente novamente.")


def ensure_crypto(python: pathlib.Path) -> None:
    try:
        subprocess.run([str(python), "-c", "from cryptography.hazmat.primitives.ciphers.aead import AESGCM"], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except subprocess.CalledProcessError:
        try:
            log("Instalando dependência opcional de criptografia do cofre...")
            subprocess.run([str(python), "-m", "pip", "install", "--disable-pip-version-check", "cryptography==46.0.4"], check=True, timeout=180)
        except Exception:
            log("Aviso: criptografia indisponível. O cofre permanecerá inacessível até instalar a dependência; não há abertura automática em texto claro.")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--testar", action="store_true")
    parser.add_argument("--instalar", action="store_true")
    parser.add_argument("--navegador", action="store_true", help="Modo legado: abre no navegador, não recomendado.")
    args = parser.parse_args()
    try:
        if not (3, 11) <= sys.version_info[:2] < (4, 0):
            raise RuntimeError("Python incompatível")
        target = HOME / "venv"
        python = target / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
        if not valid(python):
            if target.exists():
                old = target.with_name("venv-antigo-" + datetime.datetime.now().strftime("%Y%m%d-%H%M%S-%f"))
                target.rename(old)
                log(f"Ambiente anterior preservado: {old}")
            log("Criando ambiente exclusivo do NexSQL...")
            venv.EnvBuilder(with_pip=True).create(target)
        if not valid(python):
            raise RuntimeError("Falha na validação do ambiente virtual")
        env = os.environ.copy()
        env.setdefault("SQLP_DATA_DIR", str(HOME / "dados"))
        old = HOME.parent / "SQLPerspectiva" / "dados"
        if not old.is_dir(): old = APP / "dados"
        new = pathlib.Path(env["SQLP_DATA_DIR"])
        if old.is_dir() and not new.exists():
            shutil.copytree(old, new)
            log("Dados anteriores copiados, original preservado.")
        subprocess.run([str(python), "-c", "import servidor,sqlite3; assert sqlite3.connect(':memory:').execute('select 1').fetchone()==(1,)"], cwd=APP, env=env, check=True)
        log("Python e núcleo validados.")
        ensure_crypto(python)
        if args.testar:
            return subprocess.call([str(python), "contrato.py"], cwd=APP, env=env)
        if args.instalar:
            ensure_optional(python)
            return 0
        if args.navegador:
            log("Abrindo modo legado no navegador.")
            return subprocess.call([str(python), "servidor.py"], cwd=APP, env=env)
        ensure_optional(python)
        log("Abrindo o NexSQL em janela própria do Windows.")
        return subprocess.call([str(python), "desktop.py"], cwd=APP, env=env)
    except Exception as e:
        log(f"ERRO: {e}")
        return 1
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    sys.exit(main())
