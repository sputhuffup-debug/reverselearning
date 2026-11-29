# SPOILERS: Chapter 16 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'ex3 right level';              Program = 'ex3'; Input = @('19');                         Exit = 0; Expect = 'You reached the top of the tower.' }
        @{ Name = 'ex3 wrong level';              Program = 'ex3'; Input = @('18');                         Exit = 1; Expect = 'Not this level.' }
        @{ Name = 'ex3 out of range';             Program = 'ex3'; Input = @('31');                         Exit = 1; Expect = 'Level out of range.' }
        @{ Name = 'ex3 solver level';             Program = 'ex3'; Input = @('{keygen}');                   Exit = 0; Expect = 'You reached the top of the tower.'
           Keygen = '..\ch15\solve_day3.py'; KeygenArgs = @('ex3') }
    )
}
