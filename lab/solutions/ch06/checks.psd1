# SPOILERS: Chapter 6 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'airlock override 13418';    Program = 'airlock';   Input = @('13418'); Exit = 0; Expect = 'Outer door open.' }
        @{ Name = 'airlock stored code, no XOR'; Program = 'airlock'; Input = @('11111'); Exit = 1; Expect = 'Wrong code. Failed cycles: 1.' }
        @{ Name = 'airlock salt of airlock 1'; Program = 'airlock';   Input = @('10076'); Exit = 1; Expect = 'Wrong code.' }
        @{ Name = 'signalbox octal 5274';      Program = 'signalbox'; Input = @('5274');  Exit = 0; Expect = 'Lever 7 pulled. Signal shows clear.' }
        @{ Name = 'signalbox decimal 2748';    Program = 'signalbox'; Input = @('2748');  Exit = 1; Expect = 'Lever jammed: bad code.' }
        @{ Name = 'signalbox wrong octal';     Program = 'signalbox'; Input = @('5273');  Exit = 1; Expect = 'Lever locked. Signal stays at danger.' }
    )
}
