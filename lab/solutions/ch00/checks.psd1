# SPOILERS: Chapter 0 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'types sizes on 64-bit Windows'; Program = 'types';    Input = @();          Exit = 0; Expect = 'char 1, short 2, int 4, long 4, long long 8, pointer 8' }
        @{ Name = 'types letter as number';        Program = 'types';    Input = @();          Exit = 0; Expect = 'letter: A 65 41' }
        @{ Name = 'types unsigned read as int';    Program = 'types';    Input = @();          Exit = 0; Expect = 'big: 4000000000, read as an int: -294967296' }
        @{ Name = 'password right PIN';            Program = 'password'; Input = @('1234');    Exit = 0; Expect = 'check_password(1234) returned 1' }
        @{ Name = 'password wrong PIN';            Program = 'password'; Input = @('1235');    Exit = 1; Expect = 'Access denied.' }
        @{ Name = 'password atoi stops at a letter'; Program = 'password'; Input = @('1234xyz'); Exit = 0; Expect = 'Access granted.' }
        @{ Name = 'password text becomes 0';       Program = 'password'; Input = @('abc');     Exit = 1; Expect = 'check_password(0) returned 0' }
        @{ Name = 'control truth rule';            Program = 'control';  Input = @();          Exit = 0; Expect = 'truth: -1 is true' }
        @{ Name = 'control for loop';              Program = 'control';  Input = @();          Exit = 0; Expect = 'for: total 29, best 9' }
        @{ Name = 'control while steps';           Program = 'control';  Input = @();          Exit = 0; Expect = 'while: 6 steps' }
        @{ Name = 'control do-while runs once';    Program = 'control';  Input = @();          Exit = 0; Expect = 'do-while: k is 101' }
        @{ Name = 'words match';                   Program = 'words';    Input = @('apple');   Exit = 0; Expect = 'strcmp returned 0' }
        @{ Name = 'words capital A sorts first';   Program = 'words';    Input = @('Apple');   Exit = 1; Expect = 'strcmp returned a negative number' }
        @{ Name = 'words bytes of the secret';     Program = 'words';    Input = @('x');       Exit = 1; Expect = '97 112 112 108 101 0' }
        @{ Name = 'pointers write through p';      Program = 'pointers'; Input = @();          Exit = 0; Expect = 'x is 7, ' }
        @{ Name = 'pointers int step';             Program = 'pointers'; Input = @();          Exit = 0; Expect = 'q + 1 is 4 bytes after q' }
        @{ Name = 'pointers long long step';       Program = 'pointers'; Input = @();          Exit = 0; Expect = 'b + 1 is 8 bytes after b' }
        @{ Name = 'pointers struct layout';        Program = 'pointers'; Input = @();          Exit = 0; Expect = 'struct player: 16 bytes, level at offset 8, score at offset 12' }
        @{ Name = 'pointers level_up through ->';  Program = 'pointers'; Input = @();          Exit = 0; Expect = 'ada has level 4 and score 350' }
    )
}
