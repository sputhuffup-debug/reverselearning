# SPOILERS: Chapter 8 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'recycle right PIN';        Program = 'recycle';  Input = @('110674');                            Exit = 0; Expect = 'Service menu open.' }
        @{ Name = 'recycle wrong PIN';        Program = 'recycle';  Input = @('110675');                            Exit = 1; Expect = 'Wrong PIN.' }
        @{ Name = 'recycle PIN in hex';       Program = 'recycle';  Input = @('1B052');                             Exit = 1; Expect = 'Wrong PIN.' }
        @{ Name = 'bikedock velo-fan codes';  Program = 'bikedock'; Input = @('velo-fan', '729803', '2e080374');    Exit = 0; Expect = 'Ride started. Have a good trip!' }
        @{ Name = 'bikedock rider codes';     Program = 'bikedock'; Input = @('rider', '633387', 'FF660501');       Exit = 0; Expect = 'Ride started.' }
        @{ Name = 'bikedock wrong code';      Program = 'bikedock'; Input = @('velo-fan', '729804');                Exit = 1; Expect = 'Code rejected.' }
        @{ Name = 'bikedock wrong token';     Program = 'bikedock'; Input = @('velo-fan', '729803', '2e080375');    Exit = 1; Expect = 'Token rejected.' }
        @{ Name = 'bikedock short name';      Program = 'bikedock'; Input = @('bob');                               Exit = 1; Expect = '4 to 16 characters' }
    )
}
