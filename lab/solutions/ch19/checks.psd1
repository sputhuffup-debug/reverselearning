# SPOILERS: Chapter 19 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'ex1 reserved part 4417 x12';  Program = 'ex1'; Input = @('4417', '12');   Exit = 0; Expect = 'Order accepted: keystone' }
        @{ Name = 'ex1 wrong quantity';          Program = 'ex1'; Input = @('4417', '13');   Exit = 1; Expect = 'Order refused.' }
        @{ Name = 'ex1 part not reserved';       Program = 'ex1'; Input = @('3075', '12');   Exit = 1; Expect = 'Order refused.' }
        @{ Name = 'ex1 unknown part';            Program = 'ex1'; Input = @('9999', '1');    Exit = 1; Expect = 'Unknown part.' }
        @{ Name = 'ex1 substitute hint';         Program = 'ex1'; Input = @('1001', '50');   Exit = 1; Expect = 'try part 1002' }
        @{ Name = 'ex2 right pick code';         Program = 'ex2'; Input = @('W4LK-TH3-L1ST'); Exit = 0; Expect = 'Pick list confirmed.' }
        @{ Name = 'ex2 code one short';          Program = 'ex2'; Input = @('W4LK-TH3-L1S');  Exit = 1; Expect = 'Wrong pick code.' }
        @{ Name = 'ex2 code one too long';       Program = 'ex2'; Input = @('W4LK-TH3-L1STX'); Exit = 1; Expect = 'Wrong pick code.' }
        @{ Name = 'garden keeper plant and code'; Program = 'garden'; Input = @('2768', '6083');           Exit = 0; Expect = 'Keeper glasshouse unlocked.' }
        @{ Name = 'garden wrong keeper code';     Program = 'garden'; Input = @('2768', '6084');           Exit = 1; Expect = 'Wrong keeper code.' }
        @{ Name = 'garden staff plant';           Program = 'garden'; Input = @('2731', '4410');           Exit = 1; Expect = 'open to visitors' }
        @{ Name = 'garden unknown tag';           Program = 'garden'; Input = @('9999');                   Exit = 1; Expect = 'No plant with that tag.' }
        @{ Name = 'party vexa opens the vault';   Program = 'party'; Args = @('vexa', '467');              Input = @(); Exit = 0; Expect = 'The vault door swings open for vexa.' }
        @{ Name = 'party wrong vault code';       Program = 'party'; Args = @('vexa', '466');              Input = @(); Exit = 1; Expect = 'the vault stays shut' }
        @{ Name = 'party rogue too low level';    Program = 'party'; Args = @('quillith', '1');            Input = @(); Exit = 1; Expect = 'Only a seasoned rogue' }
        @{ Name = 'party unknown hero';           Program = 'party'; Args = @('gandor', '1');              Input = @(); Exit = 1; Expect = 'No hero by that name' }
        @{ Name = 'party no arguments';           Program = 'party';                                       Input = @(); Exit = 2; Expect = 'Usage: party <hero> <vault code>' }
    )
}
