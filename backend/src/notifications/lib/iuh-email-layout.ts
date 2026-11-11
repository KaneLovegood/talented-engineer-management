import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { SendMailOptions } from 'nodemailer';

const ASSET_DIRECTORY = join(__dirname, 'assets');

const INLINE_ASSETS = [
  { cid: 'iuh-logo', filename: 'iuh-logo.png' },
  { cid: 'iuh-top-cubes', filename: 'iuh-top-cubes.png' },
  { cid: 'iuh-lower-cubes', filename: 'iuh-lower-cubes.png' },
  { cid: 'iuh-footer', filename: 'iuh-footer.png' },
] as const;

function stripDocumentShell(html: string): string {
  return html
    .replace(/<!doctype[^>]*>/i, '')
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, '')
    .replace(/<\/?html\b[^>]*>/gi, '')
    .replace(/<body\b[^>]*>/i, '')
    .replace(/<\/body>/i, '');
}

function buildInlineAssets(): NonNullable<SendMailOptions['attachments']> {
  return INLINE_ASSETS.map(({ cid, filename }) => ({
    cid,
    content: readFileSync(join(ASSET_DIRECTORY, filename)),
    filename,
    contentDisposition: 'inline',
  }));
}

export function buildIuhEmailLayout(content: string): {
  attachments: NonNullable<SendMailOptions['attachments']>;
  html: string;
} {
  const body = stripDocumentShell(content);

  return {
    attachments: buildInlineAssets(),
    html: `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body style="margin:0;padding:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#24324a;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:596px;background:#ffffff;">
          <tr>
            <td height="125" valign="top" style="height:125px;padding:20px 16px 0 48px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td valign="top"><img src="cid:iuh-logo" width="190" alt="Industrial University of Ho Chi Minh City" style="display:block;width:190px;height:auto;border:0;"></td>
                  <td align="right" valign="top"><img src="cid:iuh-top-cubes" width="104" alt="" style="display:block;width:104px;height:auto;border:0;"></td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td valign="top" style="padding:22px 48px 16px;">${body}</td>
          </tr>
          <tr>
            <td valign="bottom" style="padding:0 0 0 12px;">
              <img src="cid:iuh-lower-cubes" width="190" alt="" style="display:block;width:190px;height:auto;border:0;">
            </td>
          </tr>
          <tr>
            <td style="padding:0;line-height:0;font-size:0;">
              <img src="cid:iuh-footer" width="596" alt="Innovation - Unity - Humanity" style="display:block;width:100%;max-width:596px;height:auto;border:0;">
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`,
  };
}
