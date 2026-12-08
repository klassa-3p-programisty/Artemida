# Monitoring

[Back to documentation index](README.md)

`artemida-status` reports host resources, services, firewall status, container state, HTTPS, certificate dates and backup information. `artemida-deploy status` provides deployment-oriented diagnostics including backend health. Both are intended for authorized operators.

```bash
sudo artemida-status
sudo artemida-deploy status
```

Review CPU, memory, disk, container health, certificate validity and backup outcomes. Interpret HTTP responses in the context of authentication requirements. A successful health check is not a substitute for end-to-end testing. Keep detailed diagnostic output internal.
