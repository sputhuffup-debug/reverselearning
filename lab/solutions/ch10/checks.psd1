# SPOILERS: Chapter 10 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# ex1o2, ex2o2 and ex3o2 are the Day 1 programs at -O2, and ex2sym is Day 1's ex2 with its symbols,
# so they take the Day 1 answers. The checkpoint's answer and write-up are in checkpoint.md.
@{
    Checks = @(
        @{ Name = 'ex4 right code';       Program = 'ex4';   Input = @('25039268');          Exit = 0; Expect = 'Door open.' }
        @{ Name = 'ex4 wrong code';       Program = 'ex4';   Input = @('25039269');          Exit = 1; Expect = 'Access refused.' }
        @{ Name = 'ex4 not a number';     Program = 'ex4';   Input = @('25039268x');         Exit = 1; Expect = 'Access refused.' }
        @{ Name = 'ex4 code from solution script'; Program = 'ex4'; Input = @('{keygen}'); Exit = 0; Expect = 'Door open.'
           Keygen = 'ex4_code.py'; KeygenArgs = @() }
    )
}
