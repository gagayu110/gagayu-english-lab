# Repository settings · 仓库设置

These files document the intended repository settings. They do not apply settings automatically. Check the live repository before changing rules. No workflow creates a repository, changes permissions or deploys.

以下文件记录仓库设置方案，实际状态以 GitHub 为准。生产部署需另行确认。

1. After clearance, check the intended owner and repository name again. [create.json](create.json) is the [authenticated user repository creation](https://docs.github.com/en/rest/repos/repos#create-a-repository-for-the-authenticated-user) payload for a **new** public repository. Never use it to replace an existing repository. Inspect any existing refs, automation, integrations and rules first.
2. Enable [private vulnerability reporting](https://docs.github.com/en/rest/repos/repos#enable-private-vulnerability-reporting-for-a-repository) and verify the Security tab. Enable [Discussions](https://docs.github.com/en/discussions/quickstart) if needed. Suggested categories are Q&A, Ideas, Language Clinic and Announcements. Do not publish a welcome post on someone else's behalf.
3. Verify that the reviewed commit is on `main`, that both CI jobs passed and that the default branch is correct. [main-protection.json](main-protection.json) is an [update branch protection](https://docs.github.com/en/rest/branches/branch-protection#update-branch-protection) payload for a new unprotected main branch. Preserve stronger existing protections and verify the job names and source app before applying any rules.
4. The proposal requires a current passing branch, a pull request and resolved conversations, including for admins. No second reviewer is required at launch so a solo maintainer can merge. Disable force pushes and deletion. Revisit approvals when another reviewer joins.
5. Read settings back and record the actual URL, commit, CI run, discussion state and protections in the release log. Never interpret a checked-in template as evidence of live settings.

拟启用讨论和私密安全报告。主分支需通过两项检查、使用 PR、解决讨论，限制同样适用于管理员，禁止强推及删除。启动期按单维护者方案设置零个强制审批，增加维护者后再讨论。上线前核对现有设置，保留更严格的保护。
