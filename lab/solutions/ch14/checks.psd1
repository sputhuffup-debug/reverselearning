# SPOILERS: Chapter 14 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# The checkpoint's answer and write-up are in checkpoint.md.
# marathon is Lab 14A. karaoke is Lab 14B, a mini checkpoint: its source is labB_karaoke.c in this folder.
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
        @{ Name = 'marathon right split';     Program = 'marathon'; Input = @('1:46:15'); Exit = 0; Expect = 'Split matches the plan.' }
        @{ Name = 'marathon even-pace split'; Program = 'marathon'; Input = @('1:45:00'); Exit = 1; Expect = "Split doesn't match" }
        @{ Name = 'marathon leading zero';    Program = 'marathon'; Input = @('01:46:15'); Exit = 1; Expect = "Split doesn't match" }
        @{ Name = 'karaoke Mira song 12';     Program = 'karaoke';  Input = @('Mira', '12', '318512'); Exit = 0; Expect = 'Encore unlocked!' }
        @{ Name = 'karaoke Mira duet 42';     Program = 'karaoke';  Input = @('Mira', '42', '343442'); Exit = 0; Expect = 'Encore unlocked!' }
        @{ Name = 'karaoke Mira 42 with 12s code'; Program = 'karaoke'; Input = @('Mira', '42', '318512'); Exit = 1; Expect = 'No encore tonight.' }
        @{ Name = 'karaoke name with a digit'; Program = 'karaoke'; Input = @('M1ra');    Exit = 1; Expect = 'Names are 3 to 15 letters.' }
        @{ Name = 'karaoke code from solution script for Oskar song 77'; Program = 'karaoke'; Input = @('Oskar', '77', '{keygen}'); Exit = 0; Expect = 'Encore unlocked!'
           Keygen = 'karaoke_code.py'; KeygenArgs = @('Oskar', '77') }
    )
}
