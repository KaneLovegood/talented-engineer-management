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
    contentDisposition: 'inline',
    filename,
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
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">
  <style>
    @media only screen and (max-width: 600px) {
      .iuh-outer-cell { padding: 0 !important; }
      .iuh-header-cell { padding: 14px 12px 4px 16px !important; height: auto !important; }
      .iuh-logo { width: 136px !important; max-width: 136px !important; }
      .iuh-top-cubes { width: 68px !important; max-width: 68px !important; }
      .iuh-body-cell { padding: 14px 16px 12px !important; }
      .iuh-lower-cubes-cell { padding: 4px 0 0 8px !important; }
      .iuh-lower-cubes { width: 112px !important; max-width: 112px !important; }
      .kstn-email-title { font-size: 19px !important; line-height: 1.35 !important; }
      .kstn-cta-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f8fafc;">
    <tr>
      <td align="center" class="iuh-outer-cell" style="padding:16px 8px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;overflow:hidden;">
          <tr>
            <td valign="top" class="iuh-header-cell" style="padding:20px 16px 6px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td valign="middle"><img src="cid:iuh-logo" width="176" alt="Industrial University of Ho Chi Minh City" class="iuh-logo" style="display:block;width:176px;max-width:100%;height:auto;border:0;"></td>
                  <td align="right" valign="top"><img src="cid:iuh-top-cubes" width="88" alt="" class="iuh-top-cubes" style="display:block;width:88px;max-width:100%;height:auto;border:0;"></td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td valign="top" class="iuh-body-cell" style="padding:16px 32px 16px;">${body}</td>
          </tr>
          <tr>
            <td valign="bottom" class="iuh-lower-cubes-cell" style="padding:4px 0 0 10px;line-height:0;font-size:0;">
              <img src="cid:iuh-lower-cubes" width="144" alt="" class="iuh-lower-cubes" style="display:block;width:144px;max-width:45%;height:auto;border:0;">
            </td>
          </tr>
          <tr>
            <td style="padding:0;line-height:0;font-size:0;">
              <img src="cid:iuh-footer" width="600" alt="Innovation - Unity - Humanity" style="display:block;width:100%;max-width:600px;height:auto;border:0;">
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
