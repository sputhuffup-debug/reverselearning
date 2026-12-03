# SPOILERS: Chapter 12 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
# ex2sym is Chapter 7's ex2 built with its symbols, so it takes the same answers.
# orchard and orchardsym are Lab 12A's labA_orchard.c without and with symbols; railway is Lab 12B.
@{
    Checks = @(
        @{ Name = 'ex2sym alice/cfb71247'; Program = 'ex2sym'; Input = @('alice', 'cfb71247'); Exit = 0; Expect = 'Valid serial.' }
        @{ Name = 'ex2sym wrong serial';  Program = 'ex2sym'; Input = @('alice', 'deadbeef'); Exit = 1; Expect = 'Invalid serial.' }
        @{ Name = 'ex2sym short name';    Program = 'ex2sym'; Input = @('bob');              Exit = 1; Expect = 'at least 4 characters' }
        @{ Name = 'ex2sym keygen serial for reverser'; Program = 'ex2sym'; Input = @('reverser', '{keygen}'); Exit = 0; Expect = 'Valid serial.'
           Keygen = '..\ch07\keygen_ex2.py'; KeygenArgs = @('reverser') }
        @{ Name = 'orchard right row 57';      Program = 'orchard';    Input = @('57');    Exit = 0; Expect = 'Plan accepted' }
        @{ Name = 'orchard busiest row 93';    Program = 'orchard';    Input = @('93');    Exit = 1; Expect = 'Plan rejected' }
        @{ Name = 'orchard no such row';       Program = 'orchard';    Input = @('58');    Exit = 1; Expect = 'No row in the orchard' }
        @{ Name = 'orchardsym right row 57';   Program = 'orchardsym'; Input = @('57');    Exit = 0; Expect = 'Plan accepted' }
        @{ Name = 'orchardsym wrong row 66';   Program = 'orchardsym'; Input = @('66');    Exit = 1; Expect = 'Plan rejected' }
        @{ Name = 'railway right train 17:13'; Program = 'railway';    Input = @('17:13'); Exit = 0; Expect = 'Connection made' }
        @{ Name = 'railway train before 16:40'; Program = 'railway';   Input = @('16:40'); Exit = 1; Expect = 'Missed connection' }
        @{ Name = 'railway no train 17:12';    Program = 'railway';    Input = @('17:12'); Exit = 1; Expect = 'No train leaves' }
        @{ Name = 'railway bad format';        Program = 'railway';    Input = @('5pm');   Exit = 1; Expect = 'HH:MM' }
    )
}
