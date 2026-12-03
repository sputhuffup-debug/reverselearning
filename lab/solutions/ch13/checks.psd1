# SPOILERS: Chapter 13 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# solar is Lab 13A and tide is Lab 13B.
@{
    Checks = @(
        @{ Name = 'ex6 right fuel';       Program = 'ex6';   Input = @('58');                Exit = 0; Expect = 'Trip plan accepted.' }
        @{ Name = 'ex6 one litre more';   Program = 'ex6';   Input = @('59');                Exit = 1; Expect = 'Trip plan rejected' }
        @{ Name = 'ex6 one litre less';   Program = 'ex6';   Input = @('57');                Exit = 1; Expect = 'Trip plan rejected' }
        @{ Name = 'ex6 not a number';     Program = 'ex6';   Input = @('58.5');              Exit = 1; Expect = 'whole number of litres' }
        @{ Name = 'solar right reading';      Program = 'solar'; Input = @('3406');  Exit = 0; Expect = 'Reading OK' }
        @{ Name = 'solar one watt more';      Program = 'solar'; Input = @('3407');  Exit = 1; Expect = 'Reading flagged' }
        @{ Name = 'solar no heat loss';       Program = 'solar'; Input = @('3735');  Exit = 1; Expect = 'Reading flagged' }
        @{ Name = 'solar not a number';       Program = 'solar'; Input = @('3406.3'); Exit = 1; Expect = 'whole number of watts' }
        @{ Name = 'tide first safe minute';   Program = 'tide';  Input = @('09:04'); Exit = 0; Expect = 'Clear to cross' }
        @{ Name = 'tide one minute early';    Program = 'tide';  Input = @('09:03'); Exit = 1; Expect = 'Not that minute' }
        @{ Name = 'tide safe but not first';  Program = 'tide';  Input = @('09:05'); Exit = 1; Expect = 'Not that minute' }
        @{ Name = 'tide bad format';          Program = 'tide';  Input = @('9.04');  Exit = 1; Expect = 'HH:MM' }
    )
}
