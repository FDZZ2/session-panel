# See the panel on your phone

By default the panel can only be opened on your own computer. If you want it on your phone, the safe way is a private network such as [Tailscale](https://tailscale.com), which is a separate product with its own account and terms.

Before you begin:

- Your computer has to be on, with the panel running.
- The Wi-Fi alone is not enough: the panel does not answer other devices, on purpose.
- **Never use Tailscale Funnel** or open a port of your router. That would put the panel on the public internet. The panel refuses visits that come through Funnel.

## Steps

1. Install Tailscale on the computer and on the phone, and sign in with **the same account** on both.
2. Allow only your account. The panel stores a fingerprint of it, not the address:

   ```sh
   node bin/panel.js phone on
   ```

3. Publish the panel inside your private network:

   ```sh
   tailscale serve --bg --http=80 4747
   ```

4. See the address with `tailscale serve status`, and open it on the phone.

Tailscale already encrypts the connection between your devices, although the address says `http`.

## Install it as an app on the phone

Phones only install apps from `https` addresses. Tailscale can give you one with `tailscale serve --bg 4747` after you enable HTTPS certificates in its settings. **That writes the name of your computer and of your network in a public list of certificates.** If the name says something private, change it first or stay with the option above, and add a normal shortcut to the home screen.

## Undo it

```sh
node bin/panel.js phone off
tailscale serve reset
```

The second command removes everything you had published with `tailscale serve`, not only the panel.
