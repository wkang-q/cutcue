# CutCue · 剪辑后字幕重排

[下载离线版 CutCue.html](https://github.com/wkang-q/cutcue/releases/latest/download/CutCue.html) · [English](https://github.com/wkang-q/cutcue/blob/main/README.md) · [自动测试](https://github.com/wkang-q/cutcue/actions)

采访剪完了。最后一句被提前放到了片头，片尾又用了一遍，中间还删了一段话。手里的字幕却只有原片版。

CutCue 用原片和成片中相同的声音找回剪辑位置，再把原有 SRT 放到新时间线上。被重复使用的句子可以出现两次，切到一半的句子会单列出来，留给人判断哪些词还能听到。手头有剪辑时间表时，可以跳过声音比对。

## 第一次使用

1. 从[发布页](https://github.com/wkang-q/cutcue/releases)保存 **CutCue.html**，用近期版本的桌面浏览器打开，点「运行内置示例」。示例用程序合成的风噪代表音轨，字幕只标记时间段。
2. 选择原片音频、剪辑版音频和原片的 UTF-8 SRT。尽量使用同一版本的对白或混音。视频解码失败时可先导出 WAV。
3. 点击字幕时间试听，在「截断」列表中检查被切断的台词，改好后逐条勾选。导出前再查看未定位的字幕，确认是否确实删掉了那些片段。
4. 保存勾选的行。关闭页面、清空或重新运行前请先导出。字幕草稿和 JSON 报告会保留初次运算的原文，手工修改仅写入勾选导出的字幕。

页面内嵌了 MoonBit 编译出的匹配程序。文件在本地处理，无需联网或注册。单段录音上限为 15 分钟和 120 MiB，单个文本文件上限为 8 MiB。匹配报告包含原始字幕，分享前请检查隐私。

## 一组可以手算的例子

下载[原始字幕](https://github.com/wkang-q/cutcue/blob/main/examples/source.srt)和[剪辑时间表](https://github.com/wkang-q/cutcue/blob/main/examples/spans.json)，选择「用剪辑时间表」，也能得到相同的位置。

| 原片字幕 | 成片中的位置 | 检查重点 |
| --- | --- | --- |
| 雾散了。 | 3.100–4.600 秒 | 时间整体后移 |
| 赶在第一班轮渡前走吧。 | 5.700–6.500 秒 | 尾部被切，原文暂时保留 |
| 等我拿伞。 | 未定位 | 原片的这一段没有用到 |
| 你听，船来了。 | 0.100–1.400 秒、6.600–7.900 秒 | 开头和结尾各用一次 |

时间表按**成片播放顺序**排列。每项填写原片起点、成片起点、时长，单位均为整数毫秒。区间含起点、不含终点。成片区间之间可以留白，不能重叠。原片区间允许重复和换序。

```json
[
  { "source_ms": 8000, "output_ms": 0, "length_ms": 2000 },
  { "source_ms": 0, "output_ms": 3000, "length_ms": 3500 },
  { "source_ms": 8000, "output_ms": 6500, "length_ms": 2000 }
]
```

匹配错了，可以导出并修改 `spans.json`，再选择时间表模式重新导入。

## 在程序中使用

MoonBit 项目里运行 `moon add wkang-q/cutcue`，在需要的包中导入 `"wkang-q/cutcue" @cc`。[最小示例](https://github.com/wkang-q/cutcue/tree/main/examples/retime)可以在源码目录用 `moon run examples/retime` 运行。

- `@cc.parse_srt` 读取字幕。`@cc.project` 将字幕映射到给定区间，结果保留原字幕和剪辑段的序号，从 0 开始计数。
- 声音输入用 `@cc.audio`。传入 4 kHz 单声道、有符号 16 位小端序 PCM 字节，需先去掉 WAV 等容器头。以 `source.index()` 建立一次索引后，可对多个剪辑版调用 `index.align(edit)`。
- 把 `alignment.spans` 传给 `@cc.project`。调用 `report.srt()` 只输出整句，调用 `report.srt(include_trimmed=true)` 可另外保留需要复核的片段。

安装 [MoonBit](https://www.moonbitlang.com/download/) 和 Node.js 22 以上版本后，可在源码目录运行以下命令。命令行音频模式还需要系统能找到 FFmpeg。每次请选择一个尚不存在的输出目录。

```sh
npm test
node tools/cutcue.mjs --map examples/spans.json examples/source.srt --out example-result
node tools/cutcue.mjs original.wav edit.m4a original.srt --out audio-result
```

`full-lines.srt` 只含完整区间，`review-draft.srt` 还保留残句。另有可修改的 `spans.json` 和包含证据的 `report.json`。没有任何字幕可放置时，程序仍然写入报告并返回状态码 2。其他处理错误返回 1。用 `npm run site` 可重新构建离线页面。

## 哪些情况需要留意

程序每隔 120 毫秒检查一个 480 毫秒的声音窗口，先按能量变化找到候选，再用波形核验偏移。时间线以 10 毫秒为单位检查，至少保留连续 160 毫秒的区间。锚点分数表示波形相关系数的千分值，不能理解为成功率。

两侧匹配位置一致时，默认可以接续不超过 1 秒的短暂停顿。对单个极轻的 10 毫秒缺口，还会检查内部波形是否相关。报告的 `pauses` 列出推断区间，`matched_ms` 包含 `bridged_ms`。取消页面上的静音接续选项，或在命令行使用 `--strict`，可以只保留有直接测量依据的部分。

适合原声仍在的等速硬切。原片本身有大量相同录音、极短镜头、变速、叠化、换配乐或长静音，都可能造成遗漏或错位。每个切点的首尾用词都应试听。工具无法听写、翻译或自动删去残句里的词。库和命令行限制每段音频最多 1 小时。

## 许可与制作

采用 [MIT 许可](https://github.com/wkang-q/cutcue/blob/main/LICENSE)。设计、编程、测试和说明文档均有 OpenAI Codex 深度参与。仓库里的测试数据由程序生成，无需个人录音或账号凭据。
