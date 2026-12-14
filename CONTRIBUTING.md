# Contributing to CueTrim

中文和英文反馈都欢迎。请先用两三条虚构字幕复现，写明操作系统、浏览器或 Node.js 版本、预期行为和实际输出。请勿上传真实人物的未公开素材、私人字幕或本地路径。

For a bug report, include a minimal synthetic SRT example, expected and actual results, and browser or Node.js version. Please omit private media, transcripts and machine-specific paths.

## Development

1. Open `index.html` directly to test browser behavior. Keep the editor usable offline without a build.
2. Change parsing and checks in `core.js` so the UI and CLI continue to agree. Add a regression case to `test/core.test.js`.
3. Run `node --test` from the repository root. No package installation is required.
4. For UI changes, verify the six-cue demo, filter the three flagged cues, fix, undo, edit, export and re-import. Test a narrow viewport too.
5. Explain the observed problem and how you checked the change in your pull request. Document any change to exported timing or text.
