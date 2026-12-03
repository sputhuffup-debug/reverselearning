# SPOILERS: Chapter 4 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'elevator negative floor';   Program = 'elevator'; Input = @('-1');       Exit = 0; Expect = 'Maintenance mode: service shaft unlocked.' }
        @{ Name = 'elevator floor 13';         Program = 'elevator'; Input = @('13');       Exit = 1; Expect = 'Floor out of range.' }
        @{ Name = 'elevator floor 5';          Program = 'elevator'; Input = @('5');        Exit = 0; Expect = 'Going to floor 5.' }
        @{ Name = 'toll staff tag ffffff01';   Program = 'toll';     Input = @('ffffff01'); Exit = 0; Expect = 'Staff tag. Barrier open.' }
        @{ Name = 'toll tag ffffff00';         Program = 'toll';     Input = @('ffffff00'); Exit = 1; Expect = 'Insufficient credit: -256 cents.' }
        @{ Name = 'toll tag 15e pays';         Program = 'toll';     Input = @('15e');      Exit = 0; Expect = 'Toll paid. Credit left: 0 cents.' }
        @{ Name = 'toll tag 80000000';         Program = 'toll';     Input = @('80000000'); Exit = 1; Expect = 'Insufficient credit' }
    )
}
