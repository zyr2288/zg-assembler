# 更新日志

### 2026-10-03 v0.3.98

- 新增插件功能，具体请参照 [内嵌插件](./doc/内嵌插件.md) 中的说明
- 重写Debug功能，更新通信协议为JsonRPC格式，具体请参考 [Debug协议](./doc/Debug接口说明.md) 中的说明
- 修复排除了 Debug 包无法运行的问题
- 修复重命名标签时可能出现的报错问题
- 修复 `65c816` 的 `JMP` 指令码错误问题
- 修改 `SM83-GB` 的寻址模式，允许使用逗号后加空格
- 修改 `SM83-GB` 的 `RST` 寻址模式，用于匹配 Mesen2

---

历史记录请查阅 ChangeLog-History.md

[![Change Log](https://img.shields.io/badge/github-black?logo=github)](https://github.com/zyr2288/zg-assembler/blob/master/ChangeLog-History.md)
[![Change Log](https://img.shields.io/badge/gitee-red?logo=gitee)](https://gitee.com/zeng_ge/zg-assembler-next/tree/master/ChangeLog-History.md)