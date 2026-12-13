# SSH access

[Back to documentation index](README.md)

Only authorized operators should connect to managed hosts. Obtain the actual hostname, username and host-key fingerprint through the internal onboarding process.

Illustrative connection (replace both placeholders):

```bash
ssh operator@example.invalid
```

Use a personal SSH key and verify the host fingerprint through a trusted channel. Never share private keys or disable host-key verification. Test new access in a separate session before retiring existing access. Access revocation is handled by administrators.
