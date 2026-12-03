# SPOILERS: Chapter 10 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
@{
    Checks = @(
        @{ Name = 'ex4 right code';       Program = 'ex4';   Input = @('25039268');          Exit = 0; Expect = 'Door open.' }
        @{ Name = 'ex4 wrong code';       Program = 'ex4';   Input = @('25039269');          Exit = 1; Expect = 'Access refused.' }
        @{ Name = 'ex4 not a number';     Program = 'ex4';   Input = @('25039268x');         Exit = 1; Expect = 'Access refused.' }
        @{ Name = 'ex4 code from solution script'; Program = 'ex4'; Input = @('{keygen}'); Exit = 0; Expect = 'Door open.'
           Keygen = 'ex4_code.py'; KeygenArgs = @() }
        @{ Name = 'hutbook right reference';  Program = 'hutbook';    Input = @('84771822');      Exit = 0; Expect = 'Booking confirmed' }
        @{ Name = 'hutbook wrong reference';  Program = 'hutbook';    Input = @('84771823');      Exit = 1; Expect = 'No booking with that reference.' }
        @{ Name = 'hutbook reference in hex'; Program = 'hutbook';    Input = @('50D83EE');       Exit = 1; Expect = 'No booking with that reference.' }
        @{ Name = 'chessclock slot 4';        Program = 'chessclock'; Input = @('4', '519525');   Exit = 0; Expect = 'Preset 4 loaded: 90 min + 30 s per move, 40 moves' }
        @{ Name = 'chessclock slot 4 wrong';  Program = 'chessclock'; Input = @('4', '519526');   Exit = 1; Expect = 'Wrong preset code.' }
        @{ Name = 'chessclock slot 3 code in slot 4'; Program = 'chessclock'; Input = @('4', '85983'); Exit = 1; Expect = 'Wrong preset code.' }
        @{ Name = 'chessclock no slot 6';     Program = 'chessclock'; Input = @('6', '1');        Exit = 1; Expect = 'No such preset slot.' }
        @{ Name = 'chessclock slot 2 from solution script'; Program = 'chessclock'; Input = @('2', '{keygen}'); Exit = 0; Expect = 'Preset 2 loaded: 15 min + 10 s'
           Keygen = 'chessclock_codes.py'; KeygenArgs = @('2') }
    )
}
