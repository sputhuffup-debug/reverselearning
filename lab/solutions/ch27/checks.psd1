# SPOILERS: Chapter 27 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. All four programs are 32-bit (PE32).
@{
    Checks = @(
        @{ Name = 'ex1 gate code 585';                 Program = 'ex1';    Input = @('585'); Exit = 0; Expect = 'Gate open.' }
        @{ Name = 'ex1 stdcall result without shift';  Program = 'ex1';    Input = @('135'); Exit = 1; Expect = 'Gate stays shut.' }
        @{ Name = 'ex1 not a number';                  Program = 'ex1';    Input = @('gate'); Exit = 2; Expect = 'Gate code is a number.' }
        @{ Name = 'ex4x86 same code as Chapter 10';    Program = 'ex4x86'; Input = @('25039268'); Exit = 0; Expect = 'Door open.' }
        @{ Name = 'ex4x86 wrong code';                 Program = 'ex4x86'; Input = @('25039269'); Exit = 1; Expect = 'Access refused.' }
        @{ Name = 'garage exit code 1405';             Program = 'garage'; Input = @('1405'); Exit = 0; Expect = 'Barrier up. Drive safely.' }
        @{ Name = 'garage without the night fee';      Program = 'garage'; Input = @('1105'); Exit = 1; Expect = 'Wrong exit code.' }
        @{ Name = 'garage the cap';                    Program = 'garage'; Input = @('1500'); Exit = 1; Expect = 'Wrong exit code.' }
        @{ Name = 'arcade checksum 773774';            Program = 'arcade'; Input = @('773774'); Exit = 0; Expect = 'Hall of fame updated: KAT is immortal.' }
        @{ Name = 'arcade prints the score';           Program = 'arcade'; Input = @('1'); Exit = 1; Expect = 'Top score: KAT 4812377640' }
    )
}
