# Chapter 2 labs: walkthroughs

SPOILERS for the [Labs](../../../docs/chapters/02-approaching-an-unknown-program.md#labs) in Chapter 2. Finish your own notes first, then compare.

The output below comes from a MinGW GCC 13 build at `-O0 -s`. The kit's GCC may place things at other addresses, and Ghidra may name locals differently; the findings stay the same.

## Lab 2A: The bus ticket validator

**Answer:** `harbour:1`, `harbour:2` and `harbour:3`. Each prints "Ticket valid for zone N. Doors opening." and exits with 0. No other code passes.

The source is [lab/ch02/labA_ticket.c](../../ch02/labA_ticket.c).

### Triage

- **Kind:** PE32+ console program (`pei-x86-64`); the usual MinGW sections; not packed.
- **Imports left after the baseline:** `fgets` (reads a line), `strcspn` (cuts the newline), `strchr` (looks for one character), `strcmp` (compares text), `strtol` (text to number), `puts`.
- **Program strings, in order:** "Ticket code: ", "Bad ticket: expected ROUTE:ZONE.", "hillside", "Route hillside is not served by this bus today.", "harbour", "Unknown route.", "Bad ticket: the zone must be a number.", "Zone out of range for this route.", "Ticket valid for zone %ld. Doors opening.".

### Hypotheses

| # | Hypothesis | Evidence | Test | Result |
| --- | --- | --- | --- | --- |
| H1 | Input is `ROUTE:ZONE`, split at `:` | "expected ROUTE:ZONE.", `strchr` | `harbour` | Confirmed: "Bad ticket: expected ROUTE:ZONE.", exit 2 |
| H2 | `hillside` is the route | The string next to a route message | `hillside:1` | Refuted: "not served by this bus today", exit 3 |
| H3 | `harbour` is the route | The string before "Unknown route." | `harbour:1`, then `bay:1` | Confirmed: "Ticket valid for zone 1", exit 0; `bay:1` prints "Unknown route.", exit 3 |
| H4 | The zone is a number | `strtol`, "the zone must be a number" | `harbour:two` | Confirmed: exit 2 |
| H5 | Only some zones pass | "Zone out of range for this route." | `harbour:4`, `harbour:0`; then Ghidra | Confirmed: both exit 1; the test is below |

### The code

Follow "Ticket code: " to `main` with Ctrl+Shift+F. After renaming, the decompiler shows something like this:

```c
  sep = strchr(line,0x3a);                        /* 0x3a = ':' */
  if (sep == (char *)0x0) {
    puts("Bad ticket: expected ROUTE:ZONE.");
    return 2;
  }
  *sep = '\0';
  iVar1 = strcmp(line,"hillside");
  if (iVar1 == 0) {
    puts("Route hillside is not served by this bus today.");
    return 3;
  }
  iVar1 = strcmp(line,"harbour");
  if (iVar1 != 0) {
    puts("Unknown route.");
    return 3;
  }
  zone = strtol(sep + 1,&end,10);
  if ((end == sep + 1) || (*end != '\0')) {
    puts("Bad ticket: the zone must be a number.");
    return 2;
  }
  if ((zone < 1) || (3 < zone)) {
    puts("Zone out of range for this route.");
    return 1;
  }
  printf("Ticket valid for zone %ld. Doors opening.\n",zone);
  return 0;
```

`(zone < 1) || (3 < zone)` rejects anything below 1 or above 3, so the zones that pass are 1, 2 and 3. Runs can't prove that: they only show the zones you happened to try.

**Exit codes:** 0 valid, 1 zone out of range, 2 bad format, 3 route problem.

**What this teaches.** Triage and a few runs find one working input fast. Listing every input that works needs the code that decides, and a decoy (`hillside`) is cheap to rule out with one run.

## Lab 2B: The museum audio-guide PIN

**Answer:** exhibit `12` takes PIN `384`. The rule is PIN = exhibit × 7 + 300, for exhibits 1 to 40; exhibit 1 takes `307`, for example. Test: `printf '12\n384\n' | ./bin/ch02/audioguide.exe; echo $?` prints "Now playing the tour for exhibit 12." and `0`.

The source is [lab/ch02/labB_audioguide.c](../../ch02/labB_audioguide.c).

### Triage

- **Kind:** PE32+ console program; the usual MinGW sections; not packed.
- **Imports left after the baseline:** `fgets`, `strcspn`, `strcmp`, `strtol`, `puts`.
- **Program strings:** "Exhibit number: ", "Exhibit numbers run from 1 to 40.", "Guide PIN: ", "museum-staff", "Staff guides are handed out at the front desk.", "A PIN is digits only.", "Now playing the tour for exhibit %ld.", "Wrong PIN for this exhibit.".

### Hypotheses

| # | Hypothesis | Evidence | Test | Result |
| --- | --- | --- | --- | --- |
| H1 | Exhibits run from 1 to 40 | The message says so; `strtol` | `41`, then `12` | Confirmed: `41` exits with 2 before the PIN prompt |
| H2 | `museum-staff` is a master PIN | A password-like string | Exhibit 12, PIN `museum-staff` | Refuted: "Staff guides are handed out at the front desk.", exit 3 |
| H3 | The PIN is a number | `strtol`, "A PIN is digits only." | PIN `abc`, then `1234` | Confirmed: exit 2, then "Wrong PIN for this exhibit.", exit 1 |
| H4 | The PIN depends on the exhibit | Only one compare before "Now playing", and it uses the exhibit | Ghidra | Confirmed: see below |
| H5 | The rule is exhibit × 7 + 300 | The decompiled compare | Exhibit 12 with `384`, exhibit 1 with `307` | Confirmed: both exit 0 |

### The code

From "Now playing the tour" (or "Guide PIN: "), the reference leads to `main`. The end of it reads like this after renaming:

```c
  iVar1 = strcmp(line,"museum-staff");
  if (iVar1 == 0) {
    puts("Staff guides are handed out at the front desk.");
    return 3;
  }
  pin = strtol(line,&end,10);
  if ((end == line) || (*end != '\0')) {
    puts("A PIN is digits only.");
    return 2;
  }
  if (pin == exhibit * 7 + 300) {
    printf("Now playing the tour for exhibit %ld.\n",exhibit);
    return 0;
  }
  puts("Wrong PIN for this exhibit.");
  return 1;
```

Ghidra may show the constant as `0x12c`; it is 300. Depending on the version, the multiply can also show as `exhibit * 8 - exhibit`, which is the same thing. For exhibit 12: 12 × 7 + 300 = 384.

The base is 10 (`strtol`'s third argument), so `0x180`, which is 384 in hex, prints "A PIN is digits only.".

**What this teaches.** A decoy string is a hypothesis to test, not an answer. When the answer is computed, the code gives you a rule, and a rule is only checked once it predicts an input you haven't tried yet.
