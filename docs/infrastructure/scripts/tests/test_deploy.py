"""Disposable Linux-container tests of the real manager and GNU timeout/flock.
External Docker/Git/systemd commands are replaced at executable boundaries.
Never run on a deployment host or mount a Docker socket into this container.
"""
import os
from pathlib import Path
import signal
import subprocess
import tempfile
import time
import unittest

SOURCE = Path(__file__).resolve().parents[1] / 'artemida-deploy'
LOCK = Path('/run/lock/artemida-deploy.lock')
CONFIG = Path('/var/lib/artemida-deploy/config')
FAKE = r'''#!/usr/bin/env bash
set -eu
name=${0##*/}
printf '%s %s\n' "$name" "$*" >> "$TEST_ROOT/trace"
case "$name" in
 sudo) shift 2; exec "$@" ;;
 git)
  shift 2
  case "$1" in branch) echo Developing ;; rev-parse) printf '%040d\n' 1 ;; esac ;;
 systemctl) exit 0 ;;
 curl) echo '{"status":"ok"}' ;;
 jq) exit 0 ;;
 docker)
  case "$1" in
   inspect) if [[ "$*" == *State.Health* ]]; then echo healthy; else echo sha256:working; fi ;;
   image) echo sha256:new ;;
   build)
    target=unknown
    while (( $# )); do
     if [[ "$1" == --target ]]; then target=$2; break; fi
     shift
    done
    printf 'build-target=%s\n' "$target" >> "$TEST_ROOT/trace"
    if [[ -e /proc/$$/fd/9 ]]; then echo inherited-lock >> "$TEST_ROOT/trace"; fi
    mode=$(cat "$TEST_ROOT/mode")
    case "$mode" in
     fail_$target) exit 42 ;;
     orphan_$target)
      (trap '' TERM; echo "$BASHPID" > "$TEST_ROOT/orphan.pid"; while :; do sleep 1; done) &
      while [[ ! -s "$TEST_ROOT/orphan.pid" ]]; do sleep .01; done
      exit 42 ;;
     hang_$target|ignore_$target)
      if [[ "$mode" == ignore_* ]]; then trap '' TERM; fi
      echo $$ > "$TEST_ROOT/build.pid"
      while :; do sleep 1; done ;;
    esac ;;
  esac ;;
esac
'''

@unittest.skipUnless(os.environ.get('ARTEMIDA_DEPLOY_TEST_SANDBOX') == '1' and
                     Path('/.dockerenv').exists() and os.geteuid() == 0,
                     'requires explicitly opted-in disposable root container')
class DeployTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='artemida deploy test ')
        self.root = Path(self.temp.name)
        self.processes = []
        for name in ('bin','source/backend','source/frontend','backend','frontend','web','releases','state/backend','state/frontend'):
            (self.root / name).mkdir(parents=True, exist_ok=True)
        for name in ('backend/Dockerfile','backend/compose.yml','backend/.env','frontend/Dockerfile'):
            (self.root / name).touch()
        self.script = self.root / 'artemida-deploy'
        self.script.write_text(SOURCE.read_text(), newline='\n')
        fake = self.root / 'bin/fake'
        fake.write_text(FAKE)
        fake.chmod(0o755)
        for command in ('docker','git','sudo','systemctl','curl','jq'):
            (self.root / 'bin' / command).symlink_to(fake)
        CONFIG.parent.mkdir(parents=True, exist_ok=True)
        config = dict(DEPLOY_USER='test', GIT_BRANCH='Developing', SOURCE_DIR=str(self.root/'source'),
            BACKEND_SOURCE=str(self.root/'source/backend'), FRONTEND_SOURCE=str(self.root/'source/frontend'),
            BACKEND_DIR=str(self.root/'backend'), FRONTEND_DIR=str(self.root/'frontend'),
            FRONTEND_ROOT=str(self.root/'web'), FRONTEND_RELEASES=str(self.root/'releases'),
            STATE_DIR=str(self.root/'state'), LOG_FILE=str(self.root/'deploy.log'),
            BACKEND_CONTAINER='test-backend', BACKEND_IMAGE='test-backend', MIGRATION_IMAGE='test-migration',
            DOCKER_NETWORK='test-network', HEALTH_URL='http://unused.test', MIN_FREE_DISK_MB='0',
            MAX_RELEASES='3', HEALTH_TIMEOUT='2', BUILD_TIMEOUT_SECONDS='1', BUILD_KILL_GRACE_SECONDS='1')
        CONFIG.write_text(''.join(f'{key}="{value}"\n' for key,value in config.items()))
        self.env = {**os.environ, 'PATH':f'{self.root/"bin"}:/usr/bin:/bin', 'TEST_ROOT':str(self.root)}
        (self.root/'mode').write_text('success')
        (self.root/'trace').touch()
    def tearDown(self):
        pids = [p.pid for p in self.processes]
        pidfile = self.root/'build.pid'
        if pidfile.exists(): pids.append(int(pidfile.read_text()))
        orphan=self.root/'orphan.pid'
        if orphan.exists(): pids.append(int(orphan.read_text()))
        # Only groups obtained from this fixture's recorded manager/build child PIDs.
        for pid in pids:
            try:
                group = os.getpgid(pid)
                if group > 1 and group != os.getpgrp(): os.killpg(group, signal.SIGKILL)
            except ProcessLookupError: pass
        for proc in self.processes:
            proc.wait(timeout=3)
            proc.stdout.close()
        self.temp.cleanup()
    def start(self, mode):
        (self.root/'mode').write_text(mode)
        out = (self.root/f'output-{len(self.processes)}').open('w+')
        proc = subprocess.Popen(['bash',str(self.script),'backend'], env=self.env,
            stdout=out, stderr=subprocess.STDOUT, start_new_session=True)
        proc.stdout = out
        self.processes.append(proc)
        return proc
    def finish(self, proc, limit=6):
        try: rc = proc.wait(timeout=limit)
        except subprocess.TimeoutExpired: self.fail('Manager exceeded bounded test deadline')
        proc.stdout.seek(0)
        return rc, proc.stdout.read()
    def ready(self):
        deadline = time.monotonic()+4
        while time.monotonic()<deadline:
            pidfile=self.root/'build.pid'
            if pidfile.exists() and pidfile.read_text().strip(): return int(pidfile.read_text())
            time.sleep(.01)  # Condition polling; not a timing assumption about cancellation.
        self.fail('Build did not reach controlled hang')
    def assert_no_activation(self):
        trace=(self.root/'trace').read_text()
        for forbidden in ('docker tag','docker run','systemctl start','up -d'):
            self.assertNotIn(forbidden,trace)
        self.assertFalse((self.root/'state/backend/current').exists())
    def assert_unlocked(self):
        self.assertTrue(LOCK.exists(),'Releasing the lock must not delete its inode')
        self.assertEqual(subprocess.run(['flock','-n',str(LOCK),'true']).returncode,0,'Child retained deployment lock')
    def test_runtime_timeout_is_bounded_and_does_not_activate(self):
        proc=self.start('hang_runtime'); self.ready()
        rc,out=self.finish(proc)
        self.assertEqual(rc,124,out)
        self.assertRegex(out,r'stage=runtime.*exit=124.*elapsed=[0-9]+s')
        self.assert_no_activation(); self.assert_unlocked()
    def test_migration_build_timeout_is_before_backup_migration_or_recreation(self):
        rc,out=self.finish(self.start('hang_migration'))
        self.assertEqual(rc,124,out)
        self.assertRegex(out,r'stage=migration.*exit=124.*elapsed=[0-9]+s')
        self.assert_no_activation(); self.assert_unlocked()
    def test_term_ignoring_build_is_force_killed_after_grace(self):
        proc=self.start('ignore_runtime'); self.ready()
        rc,out=self.finish(proc)
        self.assertEqual(rc,137,out)
        self.assert_no_activation(); self.assert_unlocked()
    def test_failure_codes_are_preserved_for_either_build(self):
        for target in ('runtime','migration'):
            with self.subTest(target=target):
                rc,out=self.finish(self.start(f'fail_{target}'))
                self.assertEqual(rc,42,out)
                self.assertIn(f'stage={target} exit=42',out)
                self.assert_no_activation(); self.assert_unlocked()
    def check_cancel(self,sig,expected):
        proc=self.start('ignore_runtime'); self.ready(); os.kill(proc.pid,sig)
        rc,out=self.finish(proc)
        self.assertEqual(rc,expected,out)
        self.assert_no_activation(); self.assert_unlocked()
        self.assertIn(f'exit={expected}',(self.root/'state/history.log').read_text())
        rc,out=self.finish(self.start('fail_runtime'))
        self.assertEqual(rc,42,out)
        self.assertNotIn('Another deployment is running',out)
    def test_sigterm_cancels_the_build_and_allows_restart(self): self.check_cancel(signal.SIGTERM,143)
    def test_sigint_cancels_the_build_and_allows_restart(self): self.check_cancel(signal.SIGINT,130)
    def test_sighup_cancels_the_build_and_allows_restart(self): self.check_cancel(signal.SIGHUP,129)
    def test_second_deploy_is_rejected_without_unlocking_the_first(self):
        first=self.start('hang_runtime'); self.ready(); inode=LOCK.stat().st_ino
        rc,out=self.finish(self.start('fail_runtime'))
        self.assertEqual(rc,1,out); self.assertIn('Another deployment is running',out)
        self.assertNotEqual(subprocess.run(['flock','-n',str(LOCK),'true']).returncode,0)
        os.kill(first.pid,signal.SIGTERM); self.finish(first)
        self.assertEqual(LOCK.stat().st_ino,inode); self.assert_unlocked()
    def test_build_child_does_not_inherit_the_lock(self):
        proc=self.start('hang_runtime'); self.ready()
        self.assertNotIn('inherited-lock',(self.root/'trace').read_text())
        os.kill(proc.pid,signal.SIGTERM); self.finish(proc); self.assert_unlocked()
    def test_orphaned_plugin_is_reaped_when_the_cli_exits_first(self):
        rc,out=self.finish(self.start('orphan_runtime')); self.assertEqual(rc,42,out)
        pid=int((self.root/'orphan.pid').read_text())
        deadline=time.monotonic()+1
        while time.monotonic()<deadline:
            stat=Path(f'/proc/{pid}/stat')
            if not stat.exists() or stat.read_text().split()[2]=='Z': break
            time.sleep(.01)
        else: self.fail('Orphaned build plugin survived after the CLI exited')
        self.assert_no_activation(); self.assert_unlocked()
    def test_invalid_timeout_is_rejected_before_build(self):
        with CONFIG.open('a') as config: config.write('BUILD_TIMEOUT_SECONDS="0"\n')
        rc,out=self.finish(self.start('success'))
        self.assertNotEqual(rc,0,out)
        self.assertNotIn('build-target=',(self.root/'trace').read_text())
    def test_successful_builds_finish_before_any_activation(self):
        rc,out=self.finish(self.start('success')); self.assertEqual(rc,0,out)
        trace=(self.root/'trace').read_text()
        self.assertLess(trace.index('build-target=runtime'),trace.index('build-target=migration'))
        self.assertLess(trace.index('build-target=migration'),trace.index('systemctl start'))
        self.assertLess(trace.index('systemctl start'),trace.index('docker run'))
        self.assertLess(trace.index('docker run'),trace.index('up -d'))
        self.assertIn('Backend deployment completed',out); self.assert_unlocked()

if __name__=='__main__': unittest.main(verbosity=2)
