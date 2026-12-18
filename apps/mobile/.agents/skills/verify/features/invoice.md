# La factura de un servicio

A Service can carry its invoice: a photo from the camera or the library, or a
PDF. It is chosen in the form, uploaded when the Service is saved, and opens
from the Service's sheet. It can be replaced or removed while editing.

## Sub-features

- `attach` the form's `id: service-invoice`; `id: service-invoice-remove` takes it off.
- `view` the Service's `id: service-detail-invoice` opens `id: invoice-viewer`: the image `id: invoice-image`, or `id: invoice-open-pdf`; `id: invoice-close`.
- `missing` a file that is gone says so: `id: invoice-missing`.

## How to get to it (user POV)

- [+] → «Registrar un servicio» → «Factura»; a Service's sheet → its invoice.

## Driving it with verify.sh

Preconditions:

- `verify.sh launch <ios|android>` ended with `doctor: OK`, with the test account set (`test user:` line).
- The account is at its baseline (`verify.sh reset <platform>`, [`README.md`](./README.md) → Test account baseline).

- **By hand.** No flow drives it yet: the system's photo picker. On a phone, record a Service with a photo, open it from the Service's sheet, replace it, remove it. `flows/media/invoice.jpg` is the sample photo; a new flow asks for it with `# Photos: media/invoice.jpg` in its header (`../SKILL.md` → Photos).

## Gotchas

- The photo library is off on a slim simulator (`../SKILL.md` → Slim simulator), and a simulator has no camera.
