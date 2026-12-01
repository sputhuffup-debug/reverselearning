# SPOILERS: Chapter 1 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect.
# Optional: Args = @('a', 'b') passes command-line arguments to the program (quoted if they contain spaces).
@{
    Checks = @(
        @{ Name = 'first right password'; Program = 'first'; Input = @('first-light');  Exit = 0; Expect = 'Unlocked: you reversed your first program!' }
        @{ Name = 'first wrong password'; Program = 'first'; Input = @('hunter2');      Exit = 1; Expect = 'Wrong password. Try again.' }
        @{ Name = 'first wrong case';     Program = 'first'; Input = @('First-Light');  Exit = 1; Expect = 'Wrong password. Try again.' }
    )
}
