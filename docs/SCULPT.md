# 厨师面部模型来源

本项目的厨师和客人使用同一套基础面部网格。[src/sculpt.json](../src/sculpt.json) 是从 [MakeHuman Community 的模型和形变数据](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) 制作的衍生数据。下列文件的文件头明确标注其于 2020 年 9 月按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 释出。这一说明仅涉及列出的美术数据。

- [3dobjs/base.obj](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj)
- [targets/macrodetails](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/targets/macrodetails) 下的 `caucasian-male-young.target`、`asian-male-young.target` 和 `african-male-young.target`
- [targets/expression/units/caucasian](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/targets/expression/units/caucasian) 下的 `eye-left-closure.target`、`eye-right-closure.target`、`eye-left-opened-up.target`、`eye-right-opened-up.target`、`eyebrows-left-up.target`、`eyebrows-right-up.target` 和 `mouth-open.target`

原始美术文件所列作者及权利人包括 Manuel Bastioni、Data Collection AB、Joel Palmius 和 Jonas Hauquier。感谢 MakeHuman 社区。

项目混合了三套成年人物参数，从基础模型截取头颈区域，重新缩放、索引并量化四边形和表情位移。运行时由 [portrait.js](../src/portrait.js) 生成三角面、计算法线、绘制肤色并控制眨眼、抬眉、张口。眼睛、发型、眉毛、服装和动作由项目代码生成。游戏无需联网请求 MakeHuman 数据。
