# Chapter 9, Exercise 9.4: the decoy, answer and model log

SPOILERS for [Exercise 9.4](../../../docs/chapters/09-capstone-solve-and-patch-ex3.md#exercise-94-the-decoy-when-the-first-guess-is-wrong-35-min). Solve `bin/ch09/ex4.exe` first, then check your work here. The source is [ex4\_decoy.c](../../ch09/ex4_decoy.c).

Offsets below come from one MinGW GCC build at `-O0`. They are representative, not guaranteed: your build may place things differently, but the shapes stay the same.

## The answer

The password is `b4ckTr4k`.

| Input | Output | Exit code |
| --- | --- | --- |
| `b4ckTr4k` | `[verify_password] attempt 1`, then "Access granted." | 0 |
| `OpenSesame2024` | the attempt line, "[verify_password] legacy password noted", then "Access denied." | 1 |
| `d2emRt2m` | the attempt line, then "Access denied." | 1 |
| `b4ckTr4kk` | the attempt line, then "Access denied." (length check) | 1 |
| `--self-test` | "[self-test] message check:", "Access granted.", "Access denied." | 2 |

## What the program does

`main` (offset `0x15FC`) reads a line, strips the newline, then:

1. If the input is `--self-test`, it calls a function at `0x1566` that prints three messages, and returns 2.
2. It calls the function at `0x14D4`, whose log lines say `[verify_password]`. That function counts the attempt and compares the input with `OpenSesame2024` using `strcmp`. The result only chooses whether to print "legacy password noted". It then returns 0 only if a character is unprintable. Any normal input passes.
3. `strlen` of the input must be 8 (`cmp rax, 0x8`).
4. It calls the function at `0x15A2`. For `i` from 0 to 7, `input[i] ^ 0x06` must equal byte `i` of the string `d2emRt2m` in `.rdata`. The compare is `cmp cl, al`, with CL the transformed input byte and AL the stored byte.
5. Only then does it print "Access granted." and return 0.

Every failure prints the same "Access denied." and returns 1, so the output never tells you which check failed.

Undo the XOR to get the password:

```python
print("".join(chr(ord(c) ^ 0x06) for c in "d2emRt2m"))   # b4ckTr4k
```

## The decoys

| Lead | Why it is tempting | What it really is |
| --- | --- | --- |
| `OpenSesame2024` | The most password-like string, passed to `strcmp` | Its `strcmp` result only picks a log line |
| `[verify_password]` log tag | It names the function after the job you are looking for | The function counts attempts and rejects unprintable input |
| Two references to "Access granted." | Breaking on either `puts` looks like finding the success path | `self_test` prints it for `--self-test` and returns 2 |
| `d2emRt2m` | 8 characters, and the length check wants 8 | The stored form: the input is XORed with `0x06` before the compare |
| One failure message | It looks like one check | Four different paths print it |

## Model hypothesis log

A good log looks like this. Wording, order and offsets will differ; what matters is that each entry has a test and that the conclusion follows from what the test showed.

```
H1  Hypothesis:   the password is OpenSesame2024
    Evidence:     most password-like string; its only reference passes it to strcmp
                  in a function that logs "[verify_password]"
    Test:         run with OpenSesame2024; expect "Access granted.", exit 0
    Showed:       "[verify_password] legacy password noted", then "Access denied.", exit 1.
                  In Ghidra, the strcmp result only decides whether that log line prints.
                  The function returns 0 only for an unprintable character.
    Revised:      REFUTED. The string is a leftover. FUN_1400014d4 renamed log_attempt,
                  not verify_password. The real check is somewhere else in main.

H2  Hypothesis:   the code that prints "Access granted." holds the check
    Evidence:     two references to "Access granted.": FUN_140001566 and main
    Test:         read FUN_140001566; run with --self-test; expect success if it is the check
    Showed:       it prints three fixed messages with no compare. --self-test prints
                  "Access granted." but the exit code is 2.
    Revised:      REFUTED for FUN_140001566 (renamed self_test): it is a message demo.
                  The real success is main's last puts, after three checks:
                  log_attempt, strlen == 8, and a call to FUN_1400015a2.

H3  Hypothesis:   the password is d2emRt2m
    Evidence:     8-character string in .rdata, read by FUN_1400015a2 in a loop of 8;
                  main requires length 8
    Test:         run with d2emRt2m; expect "Access granted."
                  Then break on cmp cl, al in FUN_1400015a2; predict CL = AL = 0x64 ('d')
    Showed:       "Access denied.", exit 1. At the first cmp, CL = 0x62 and AL = 0x64.
                  The xor eax, 0x6 before the cmp changed my 'd' into 'b'.
    Revised:      REFUTED. The stored bytes are the password XORed with 0x06.
                  FUN_1400015a2 renamed check_password. Undo the XOR: b4ckTr4k.

H4  Hypothesis:   the password is b4ckTr4k
    Evidence:     H3: stored byte = input byte ^ 0x06, for 8 bytes
    Test:         run with b4ckTr4k; expect "Access granted.", exit 0
    Showed:       "[verify_password] attempt 1", "Access granted.", exit 0
    Revised:      CONFIRMED.
```

## Common mistakes

- Stopping at H1 and deciding the program is broken. A refuted guess is a result; go back to the references.
- Treating the `--self-test` output as a pass. Always record the exit code.
- Naming the function at `0x14D4` `verify_password` because its log says so. Name a function for what it does.
- Typing `d2emRt2m` without reading the `xor eax, 0x6` before the `cmp`. This is the same lesson as the checkpoint's table: read the code that uses the data, not only the data.
- Patching instead of solving. Changing the `jne` after the call to `check_password` to `jmp` makes any 8-character input pass, but the exercise asks for the password and the log.
