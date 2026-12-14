# CueTrim

**离线校对中英 SRT 字幕，预览它们在竖屏视频里的样子。** 用浏览器打开就能操作，字幕和视频留在本机。支持命令行和 JSON 报告。

[下载首版](https://github.com/lianyin910-pixel/cuetrim/releases/tag/v0.1.0) · [English](#english) · [更新记录](CHANGELOG.md) · [反馈问题](https://github.com/lianyin910-pixel/cuetrim/issues)

![CueTrim 编辑器用海岸末班车示例标出时间重叠、单行过长和停留过短三种问题](docs/editor.png)

## 一分钟试用

1. 下载 **Source code (zip)**，解压整个文件夹，用近期版本的 Chrome 或 Edge 打开 `index.html`。无需安装 Node.js 或启动服务器。
2. 点 **待检查**。示例中，第 2 条比上一条结束时间早开始了 400 毫秒，第 3 条英文太长，第 4 条只停留 600 毫秒。
3. 点 **一键修复**，再点 **全部字幕**。第 1 条结束时间会提前到 2.8 秒，第 3 条按词换行，第 4 条延长至 900 毫秒。可点 **撤销** 对比。
4. **导入 SRT** 后，可选 **本地视频**。点任意字幕定位，点 **编辑** 修改时间或文本。导出时会下载一个以 `.checked.srt` 结尾的新文件。

编辑记录只保存在当前页面，关闭前请导出。视频仅供预览，工具不会把字幕烧录进视频。

## 哪些问题能自动处理

| 提示 | 判断方式 | 一键修复 |
| --- | --- | --- |
| 时间重叠 | 开始时间早于此前的最晚结束时间 | 在有足够空间时缩短前一条 |
| 停留过短 | 时长不足 900 毫秒 | 在下一条开始前有空间时延长至 900 毫秒 |
| 单行过长 | 默认超过 28 个宽度单位 | 尝试平衡两行，保留英文单词 |
| 语速过快 | 每秒超过 18 个非空白宽度单位 | 复核文案和语音节奏 |
| 超过两行 | 有三行或更多 | 手动取舍双语内容 |
| 时长无效、顺序异常 | 结束时间不晚于开始时间，或起点倒序 | 手动校准 |

默认将汉字视为 2 个单位，英文字母视为 1 个。以上都是可读性提示，字宽估算无法精确模拟每种字体。多说话人字幕可能故意重叠，应用修复前请检查语境。

- 所有开始时间都保持原样。起点重复或倒序时，整份文件跳过自动调时。末条缺少下一条作为边界，保留原时长。
- 已有换行、包含尖括号或无法分成两行的字幕不会自动断行。预览按纯文本显示，样式标签也会计入宽度。
- 支持 UTF-8 纯文本 SRT，时间格式为 `HH:MM:SS,mmm` 或 `HH:MM:SS.mmm`。字幕块用空行分隔。导出统一重新编号并使用逗号毫秒和 LF 换行。带定位参数的时间行暂不支持。
- 预览依赖浏览器的视频解码能力。界面没有上传、遥测或第三方脚本。

## English

CueTrim checks Chinese and English SRT files locally. Download and extract the full [source ZIP](https://github.com/lianyin910-pixel/cuetrim/archive/refs/tags/v0.1.0.zip), then open `index.html` in a recent Chrome or Edge. The interface is in Chinese. Use **导入 SRT** to load captions, **本地视频** to attach a video, **待检查** to filter findings, **一键修复** to apply fixes, **撤销** to undo and **导出字幕** to save a copy. Export before closing the tab.

### Command line

Node.js 20 or later with full ICU. No dependencies or install step.

```sh
node cli.js examples/demo.srt --json
node cli.js examples/demo.srt --fix checked.srt
node --test
```

The demo reports `overlap` on cue 2, `wide` on cue 3 and `short` on cue 4. Fixing it yields six cues with zero findings. Choose a fresh output path each time. Existing files are never overwritten by the CLI.

| Exit code | Meaning |
| --- | --- |
| 0 | No findings |
| 1 | Findings remain in the input or, with `--fix`, the output |
| 2 | Invalid arguments, malformed input or file error |

`--json` returns a cue count and findings with one-based cue positions, timestamps and issue codes. It omits subtitle text. Other codes are `fast`, `lines`, `order` and `duration`.

The defaults flag more than two lines, over 28 estimated units per line, over 18 non-space units per second or durations below 900 ms. Han characters count as two units and Latin letters as one. Widths are estimates. Review intentional overlaps before applying fixes. Fixes keep all start times, skip retiming for duplicate or unsorted starts, keep the final end time and preserve existing multiline layouts. Input must be plain UTF-8 SRT without timestamp positioning settings.

[Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)
