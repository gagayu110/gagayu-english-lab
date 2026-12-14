# Security · 安全政策

The current review baseline is **0.0.3**. Earlier snapshots have no separate maintenance commitment. 当前安全检查基线为 0.0.3，旧快照没有单独维护承诺。

## Report in private · 私下报告

Use **Security → Report a vulnerability** on the official GitHub repository when available. If that option is unavailable, use a verified private maintainer channel. Without one, request a private contact with no incident details. Do not include secrets, a learner export or technical details in public issues, discussions or pull requests.

正式仓库启用私密报告后，请使用 GitHub 的「Security → Report a vulnerability」。未启用时，请联系维护者已验证的私密渠道。暂无渠道时只请求私下联系，不公开问题细节、真实学习数据或任何凭据。

Include the version, affected page, browser, expected behavior, impact and safe steps using invented data. Redact personal paths, identifying screenshots and all token values. Maintainers should acknowledge privately, assess impact, coordinate a fix, add a regression test and agree on disclosure timing with the reporter.

请说明版本、页面、浏览器、预期行为、影响和使用虚构数据的复现步骤。维护者应私下确认、评估、修复、补充回归测试，并与报告者协调披露时间。

## Data boundaries · 数据边界

- Progress stays in localStorage. Optional word packs use IndexedDB. Browser storage and exported JSON may reveal learning habits. 学习进度和词库保存在当前浏览器，导出文件可能暴露学习习惯。
- Application audio requests are opt-in. The audio host can receive a word ID and request metadata. Browser or operating system voices have their own privacy behavior. 在线录音需主动开启，系统语音的联网行为取决于设备。
- Keep production credentials, deployment utilities, private keys, backups and browser caches outside this tree. Never use real learner records in tests. 生产凭据、运维工具、密钥、备份和浏览器缓存不得入库。

## Before publishing · 公开前

Review tracked, untracked and ignored files, every Git ref, commit metadata, archived assets and generated output. Run a redacted directory and full-history scan. CI does not cover private files outside Git. If a real credential is exposed, halt publication, revoke or rotate it with the owner, assess usage and coordinate any history cleanup. Never put secret values in logs or reports.

检查所有引用、提交元数据、未跟踪与忽略文件、压缩包及生成物。发现真实凭据泄露时立即暂停公开，联系所有者吊销或轮换凭据，评估影响，协调历史清理并复查。报告仅描述文件类别与处理状态。
