# SPOILERS: Chapter 14 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# ex1o2, ex2o2 and ex3o2 are the Day 1 programs at -O2, and ex2sym is Day 1's ex2 with its symbols,
# so they take the Day 1 answers. The checkpoint's answer and write-up are in checkpoint.md.
@{
    Checks = @(
        @{ Name = 'ex5 right pass';       Program = 'ex5';   Input = @('FR4ME-W4LK3R');      Exit = 0; Expect = 'Boarding pass accepted.' }
        @{ Name = 'ex5 wrong pass';       Program = 'ex5';   Input = @('FR4ME-WALKER');      Exit = 1; Expect = 'Boarding pass rejected.' }
        @{ Name = 'ex5 pass too long';    Program = 'ex5';   Input = @('FR4ME-W4LK3R2');     Exit = 1; Expect = 'Boarding pass rejected.' }
        @{ Name = 'checkpoint locker 42 right PIN'; Program = 'checkpoint'; Input = @('42', '578266'); Exit = 0; Expect = 'Locker open.' }
        @{ Name = 'checkpoint locker 42 wrong PIN'; Program = 'checkpoint'; Input = @('42', '578267'); Exit = 1; Expect = 'Wrong PIN.' }
        @{ Name = 'checkpoint locker 7 right PIN';  Program = 'checkpoint'; Input = @('7', '748026');  Exit = 0; Expect = 'Locker open.' }
        @{ Name = 'checkpoint locker 7 with 42s PIN'; Program = 'checkpoint'; Input = @('7', '578266'); Exit = 1; Expect = 'Wrong PIN.' }
        @{ Name = 'checkpoint no such locker'; Program = 'checkpoint'; Input = @('100');          Exit = 1; Expect = 'No such locker.' }
        @{ Name = 'checkpoint PIN from solution script for locker 17'; Program = 'checkpoint'; Input = @('17', '{keygen}'); Exit = 0; Expect = 'Locker open.'
           Keygen = 'checkpoint_pin.py'; KeygenArgs = @('17') }
    )
}
