# Redis

[Back to documentation index](README.md)

Redis supports backend session storage through RedisStore. It is not the primary database for educational records. Authentication, memory limits and persistence must be configured by the operator. Keep Redis private and avoid exposing session contents in logs.

Monitor connectivity, memory usage and persistence. A healthy Redis process does not by itself prove that application login works; validate authentication with a permitted test account. Do not flush shared Redis data as a troubleshooting shortcut.
