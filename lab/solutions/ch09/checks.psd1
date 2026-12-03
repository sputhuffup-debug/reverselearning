# SPOILERS: Chapter 9 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'ex3 right key';      Program = 'ex3'; Input = @('R3v3rs1ng_D4y1');      Exit = 0; Expect = 'License OK.' }
        @{ Name = 'ex3 wrong key';      Program = 'ex3'; Input = @('R3v3rs1ng');           Exit = 0; Expect = 'Bad license key.' }
        @{ Name = 'ex4 right password';     Program = 'ex4'; Input = @('b4ckTr4k');       Exit = 0; Expect = 'Access granted.' }
        @{ Name = 'ex4 decoy string';       Program = 'ex4'; Input = @('OpenSesame2024'); Exit = 1; Expect = 'Access denied.' }
        @{ Name = 'ex4 stored bytes as text'; Program = 'ex4'; Input = @('d2emRt2m');     Exit = 1; Expect = 'Access denied.' }
        @{ Name = 'ex4 one character off';  Program = 'ex4'; Input = @('b4ckTr4x');       Exit = 1; Expect = 'Access denied.' }
        @{ Name = 'ex4 too long';           Program = 'ex4'; Input = @('b4ckTr4kk');      Exit = 1; Expect = 'Access denied.' }
        @{ Name = 'ex4 self-test is not success'; Program = 'ex4'; Input = @('--self-test'); Exit = 2; Expect = 'message check:' }
        @{ Name = 'checkpoint right code';    Program = 'checkpoint'; Input = @('Br34kp01nt'); Exit = 0; Expect = 'Unlocked. Checkpoint passed.' }
        @{ Name = 'checkpoint wrong code';    Program = 'checkpoint'; Input = @('Br34kp01nx'); Exit = 1; Expect = 'Wrong code.' }
        @{ Name = 'checkpoint table as text'; Program = 'checkpoint'; Input = @('Bs57ou68v}'); Exit = 1; Expect = 'Wrong code.' }
        @{ Name = 'checkpoint wrong length';  Program = 'checkpoint'; Input = @('Br34k');      Exit = 1; Expect = 'Wrong length.' }
        @{ Name = 'gpsunlock right key';      Program = 'gpsunlock'; Input = @('Sh04l-W4ter');  Exit = 0; Expect = 'Offshore charts unlocked.' }
        @{ Name = 'gpsunlock wrong key';      Program = 'gpsunlock'; Input = @('Sh04l-W4tex');  Exit = 1; Expect = 'Unlock key rejected.' }
        @{ Name = 'telescope right key';      Program = 'telescope'; Input = @('Andr0meda-31'); Exit = 0; Expect = 'Key accepted. Full version unlocked.' }
        @{ Name = 'telescope wrong key';      Program = 'telescope'; Input = @('Andr0meda-32'); Exit = 1; Expect = 'Invalid observatory key.' }
        @{ Name = 'telescope key too short';  Program = 'telescope'; Input = @('Andr0meda-3');  Exit = 1; Expect = 'Invalid observatory key.' }
        @{ Name = 'telescope trial expired';  Program = 'telescope'; Input = @('x');            Exit = 1; Expect = 'Trial ended 12 nights ago.' }
    )
}
