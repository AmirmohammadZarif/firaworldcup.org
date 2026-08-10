# Email intake worker

Cloudflare Email Worker behind an address such as `news@firaworldcup.org`.

Verifies the sender against the trusted list and its SPF/DKIM result, then
turns the message into a Markdown commit: subject becomes the title, body
becomes the content, attachments become the images.

Mail from anyone not on the trusted list is dropped.

Added in Phase 5.
