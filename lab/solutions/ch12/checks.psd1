# SPOILERS: Chapter 12 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# ex2sym is Chapter 7's ex2 built with its symbols, so it takes the same answers.
@{
    Checks = @(
        @{ Name = 'ex2sym alice/cfb71247'; Program = 'ex2sym'; Input = @('alice', 'cfb71247'); Exit = 0; Expect = 'Valid serial.' }
        @{ Name = 'ex2sym wrong serial';  Program = 'ex2sym'; Input = @('alice', 'deadbeef'); Exit = 1; Expect = 'Invalid serial.' }
        @{ Name = 'ex2sym short name';    Program = 'ex2sym'; Input = @('bob');              Exit = 1; Expect = 'at least 4 characters' }
        @{ Name = 'ex2sym keygen serial for reverser'; Program = 'ex2sym'; Input = @('reverser', '{keygen}'); Exit = 0; Expect = 'Valid serial.'
           Keygen = '..\ch07\keygen_ex2.py'; KeygenArgs = @('reverser') }
    )
}
