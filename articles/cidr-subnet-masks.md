# CIDR and Subnet Masks Explained

The direct answer: CIDR `/24` means the first 24 bits of an IP address are used for the network and the last 8 bits are for hosts. That is the same thing as subnet mask `255.255.255.0`. Here is how to read CIDR notation, count usable hosts, and understand why two addresses in every subnet are reserved.

## What CIDR means

CIDR stands for Classless Inter-Domain Routing. The number after the slash tells you how many bits of the IP address are used for the network, leaving the rest for individual devices (hosts).

In IPv4, an address is 32 bits. A `/24` means the first 24 bits are the network and the last 8 bits are for hosts.

## CIDR to subnet mask reference

| CIDR | Subnet mask | Total addresses | Usable hosts |
|---|---|---|---|
| /8 | 255.0.0.0 | 16,777,216 | 16,777,214 |
| /16 | 255.255.0.0 | 65,536 | 65,534 |
| /24 | 255.255.255.0 | 256 | 254 |
| /25 | 255.255.255.128 | 128 | 126 |
| /26 | 255.255.255.192 | 64 | 62 |
| /27 | 255.255.255.224 | 32 | 30 |
| /28 | 255.255.255.240 | 16 | 14 |
| /29 | 255.255.255.248 | 8 | 6 |
| /30 | 255.255.255.252 | 4 | 2 |
| /32 | 255.255.255.255 | 1 | 1 |

*Usable hosts is always total addresses minus two.*

## Why usable hosts is always two less

In every subnet, two addresses are reserved and cannot be assigned to a device:

- **Network address** — identifies the subnet itself (all host bits set to 0).
- **Broadcast address** — sends to every device on the subnet (all host bits set to 1).

That is why a `/24` has 256 total addresses but only 254 usable ones.

## A worked example

Take `192.168.1.0/24`:

- Network address: 192.168.1.0
- Usable range: 192.168.1.1 to 192.168.1.254
- Broadcast address: 192.168.1.255
- Subnet mask: 255.255.255.0

If you need fewer hosts, move to a smaller mask. `/25` splits the same block into two halves of 126 usable hosts each.

## From experience

I have seen teams allocate a `/24` for an office with ten devices, then run out of addresses when they added IoT sensors, printers, and guest Wi-Fi. They had not counted the network and broadcast addresses, and they had not left headroom. The fix was re-subnetting to a `/23`, which doubled the usable space. The lesson: always size for growth, and remember the −2.

## The honest limit

This guide covers IPv4. IPv6 uses a different addressing model (128-bit addresses, typically `/64` per subnet) and does not use subnet masks in dotted-decimal form.

## Reference links

- [CIDR Tutorial](https://www.inetdaemon.com/tutorials/internet/cidr/)
- [ARIN — IP address resources](https://www.arin.net/)
- [RFC 4632 — Classless Inter-domain Routing (CIDR)](https://datatracker.ietf.org/doc/html/rfc4632)

Try it yourself: [Open the subnet calculator](tools/subnet.html) · [IP address validator](tools/ip-check.html)

---

Written by **Vinod Kumar Rodda** — Operator of Toolbench. All calculators run entirely in your browser; nothing you type is uploaded.

Published 29 October 2026
