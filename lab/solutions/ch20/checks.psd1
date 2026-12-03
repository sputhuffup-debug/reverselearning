# SPOILERS: Chapter 20 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
@{
    Checks = @(
        @{ Name = 'ex3 restock 7002 x13';        Program = 'ex3'; Input = @('7002', '13');   Exit = 0; Expect = 'Restock approved: 13 x valve' }
        @{ Name = 'ex3 part not on the shelf';   Program = 'ex3'; Input = @('7007', '40');   Exit = 1; Expect = 'Restock rejected.' }
        @{ Name = 'ex3 untracked part';          Program = 'ex3'; Input = @('7003', '19');   Exit = 1; Expect = 'Restock rejected.' }
        @{ Name = 'ex3 wrong quantity';          Program = 'ex3'; Input = @('7002', '12');   Exit = 1; Expect = 'Restock rejected.' }
        @{ Name = 'zoo keeper code 21567849';    Program = 'zoo'; Input = @('21567849');      Exit = 0; Expect = 'Rounds confirmed.' }
        @{ Name = 'zoo capybara still counted';  Program = 'zoo'; Input = @('215678439');     Exit = 1; Expect = 'Wrong keeper code.' }
        @{ Name = 'zoo table order, not times';  Program = 'zoo'; Input = @('42617598');      Exit = 1; Expect = 'Wrong keeper code.' }
        @{ Name = 'roster lookup 3107';          Program = 'roster'; Input = @('3107');       Exit = 0; Expect = 'Engineer Haddad, deck 6, clearance 3, 240 shifts.' }
        @{ Name = 'roster relief of 3115';       Program = 'roster'; Input = @('3115');       Exit = 0; Expect = 'Relief: Okonkwo' }
        @{ Name = 'roster unknown ID';           Program = 'roster'; Input = @('3199');       Exit = 1; Expect = 'No crew member with that ID.' }
        @{ Name = 'airlock relief 4203, PIN 4754'; Program = 'airlock'; Input = @('4203', '4754'); Exit = 0; Expect = 'Override accepted. Airlock cycling for Castillo.' }
        @{ Name = 'airlock last watch, no relief'; Program = 'airlock'; Input = @('4206', '30625'); Exit = 1; Expect = 'Override refused.' }
        @{ Name = 'airlock PIN not unscrambled';   Program = 'airlock'; Input = @('4203', '4752');  Exit = 1; Expect = 'Override refused.' }
    )
}
