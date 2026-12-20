"""Loopback SFTP fixture. The parent test closes stdin to stop it."""
import asyncio
import json
import sys
import tempfile
from pathlib import Path

import asyncssh


async def main():
    with tempfile.TemporaryDirectory(prefix="artemida-sftp-") as directory:
        root = Path(directory)
        data = root / "jail" / "files"
        data.mkdir(parents=True)
        host = asyncssh.generate_private_key("ssh-ed25519")
        client = asyncssh.generate_private_key("ssh-ed25519")
        client.write_private_key(root / "identity")

        class Server(asyncssh.SSHServer):
            def public_key_auth_supported(self):
                return True

            def validate_public_key(self, username, key):
                return username == "fixture" and key == client.convert_to_public()

        class Files(asyncssh.SFTPServer):
            def __init__(self, channel):
                super().__init__(channel, chroot=str(data.parent))

            def rename(self, oldpath, newpath):
                if (root / "fail-second").exists() and len(list(data.glob("*.part"))) < len(list(data.iterdir())):
                    raise asyncssh.SFTPPermissionDenied("Simulated rename failure")
                super().rename(oldpath, newpath)
                if (root / "disconnect").exists():
                    (root / "disconnect").unlink()
                    self.connection.abort()

            def remove(self, path):
                if (root / "deny-delete").exists():
                    raise asyncssh.SFTPPermissionDenied("Simulated deletion failure")
                return super().remove(path)

        async with await asyncssh.create_server(
            Server, "127.0.0.1", 0, server_host_keys=[host],
            sftp_factory=Files, allow_scp=False
        ) as server:
            print(json.dumps(dict(root=directory, port=server.get_port(),
                                  fingerprint=host.get_fingerprint())), flush=True)
            await asyncio.to_thread(sys.stdin.readline)


asyncio.run(main())
