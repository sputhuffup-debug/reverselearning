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
        @{ Name = 'checkpoint right code';    Program = 'checkpoint'; Input = @('Br34kp01nt'); Exit = 0; Expect = 'Unlocked. Checkpoint passed.' }
        @{ Name = 'checkpoint wrong code';    Program = 'checkpoint'; Input = @('Br34kp01nx'); Exit = 1; Expect = 'Wrong code.' }
        @{ Name = 'checkpoint table as text'; Program = 'checkpoint'; Input = @('Bs57ou68v}'); Exit = 1; Expect = 'Wrong code.' }
        @{ Name = 'checkpoint wrong length';  Program = 'checkpoint'; Input = @('Br34k');      Exit = 1; Expect = 'Wrong length.' }
    )
}
