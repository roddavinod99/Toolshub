# Release repair — approved local scope

Keep the 197 live tools. Both runners use a quoted recursive test glob.
Retire weather at source so neither static server, sitemap nor API offers it.
Install locked dependencies as the deploy operator in a new release; give
Caddy and Node only `public/` as the document root. Lock ownership after installation.

## Approaches

| Reference | Workflow | Trade-off |
| --- | --- | --- |
| [Squoosh](https://github.com/GoogleChromeLabs/squoosh) | Local encoding | No upload; browser codecs vary |
| [CloudConvert](https://cloudconvert.com/jpeg-converter) | Select a target and upload | Requires transferring the file |
| Approved hybrid | Preview locally, select one target, confirm only if needed | One additional action for remote output |

[Audit baseline](https://github.com/roddavinod99/Toolshub/commit/f7dcce8):
one selection triggered four uploads and HEIC failed. High confidence from
the code and reported Chromium run, no claim of broader demand.
[Sharp](https://sharp.pixelplumbing.com/api-output/#heif) needs additional
HEVC support. Defer HEIC and bulk conversions. Use original code with
existing Sharp and [Canvas MIME validation](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob);
no third-party code or new licences. Retain shared shell, preview, drop,
width, quality, result size, reset and download. Explain format limits and
upload behaviour before selection. No change to the production host.
