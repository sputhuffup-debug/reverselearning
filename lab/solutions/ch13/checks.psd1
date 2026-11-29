# SPOILERS: Chapter 13 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# ex1o2, ex2o2 and ex3o2 are the Day 1 programs at -O2, and ex2sym is Day 1's ex2 with its symbols,
# so they take the Day 1 answers. The checkpoint's answer and write-up are in checkpoint.md.
@{
    Checks = @(
        @{ Name = 'ex6 right fuel';       Program = 'ex6';   Input = @('58');                Exit = 0; Expect = 'Trip plan accepted.' }
        @{ Name = 'ex6 one litre more';   Program = 'ex6';   Input = @('59');                Exit = 1; Expect = 'Trip plan rejected' }
        @{ Name = 'ex6 one litre less';   Program = 'ex6';   Input = @('57');                Exit = 1; Expect = 'Trip plan rejected' }
        @{ Name = 'ex6 not a number';     Program = 'ex6';   Input = @('58.5');              Exit = 1; Expect = 'whole number of litres' }
    )
}
