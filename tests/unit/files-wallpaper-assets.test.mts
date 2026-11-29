import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseAssetCatalog } from '../../scripts/vite/files-wallpaper-assets.ts';

describe('files-wallpaper-assets 的清单解析', () => {
  it('把一条清单收成 ID → 下载信息', () => {
    const catalog = parseAssetCatalog({
      Assets: [
        {
          DesktopPictureID: 'Big Sur',
          _DownloadSize: 138_805_013,
          __BaseURL: 'https://cdn.example.com/a/',
          __RelativePath: 'b/c.zip',
          _Measurement: 'sha1base64=',
        },
      ],
    });

    assert.deepEqual(catalog.get('Big Sur'), {
      bytes: 138_805_013,
      id: 'Big Sur',
      sha1: 'sha1base64=',
      url: 'https://cdn.example.com/a/b/c.zip',
    });
  });

  it('缺字段的条目跳过，校验值缺失记 null', () => {
    const catalog = parseAssetCatalog({
      Assets: [
        { DesktopPictureID: '缺体积', __BaseURL: 'https://cdn/', __RelativePath: 'x.zip' },
        {
          DesktopPictureID: '没有校验',
          _DownloadSize: 1,
          __BaseURL: 'https://cdn/',
          __RelativePath: 'y.zip',
        },
        null,
        'noise',
      ],
    });

    assert.equal(catalog.size, 1);
    assert.equal(catalog.get('没有校验')?.sha1, null);
  });

  it('清单结构不符合预期时给空表', () => {
    assert.equal(parseAssetCatalog(null).size, 0);
    assert.equal(parseAssetCatalog({}).size, 0);
    assert.equal(parseAssetCatalog({ Assets: 'nope' }).size, 0);
  });
});

describe('xml-plist 的解析', () => {
  it('对象 / 数组 / 数字 / 布尔 / base64 数据都能还原', async () => {
    const { parseXmlPlist } = await import('../../scripts/vite/xml-plist.ts');
    const parsed = parseXmlPlist(`<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0">
<dict>
  <key>Assets</key>
  <array>
    <dict>
      <key>DesktopPictureID</key>
      <string>Big &amp; Sur</string>
      <key>_DownloadSize</key>
      <integer>138805013</integer>
      <key>ratio</key>
      <real>1.5</real>
      <key>flag</key>
      <true/>
    </dict>
  </array>
  <key>Measurement</key>
  <data>
    YWJj
    ZGVm
  </data>
</dict>
</plist>`) as Record<string, unknown>;

    assert.deepEqual((parsed.Assets as unknown[])[0], {
      DesktopPictureID: 'Big & Sur',
      _DownloadSize: 138_805_013,
      flag: true,
      ratio: 1.5,
    });
    assert.equal(parsed.Measurement, 'YWJjZGVm');
  });

  it('空输入与纯文本不炸', async () => {
    const { parseXmlPlist } = await import('../../scripts/vite/xml-plist.ts');

    assert.equal(parseXmlPlist(''), null);
    assert.equal(parseXmlPlist('not a plist'), null);
  });
});
