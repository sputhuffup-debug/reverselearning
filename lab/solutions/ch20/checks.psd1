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
    )
}
