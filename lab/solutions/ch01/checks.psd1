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
        @{ Name = 'bakery right code';    Program = 'bakery';  Input = @('golden-crust-12');         Exit = 0; Expect = 'Order ready: two sourdough loaves' }
        @{ Name = 'bakery menu word';     Program = 'bakery';  Input = @('sourdough');               Exit = 1; Expect = 'No order with that code.' }
        @{ Name = 'library card and branch'; Program = 'library'; Input = @('LC-2417', 'north-wing'); Exit = 0; Expect = 'Welcome back! You may borrow up to 6 books.' }
        @{ Name = 'library demo card';    Program = 'library'; Input = @('LC-0000');                 Exit = 1; Expect = 'Demo card: borrowing is switched off.' }
        @{ Name = 'library wrong branch'; Program = 'library'; Input = @('LC-2417', 'south-wing');   Exit = 1; Expect = 'This card belongs to another branch.' }
        @{ Name = 'library order swapped'; Program = 'library'; Input = @('north-wing', 'LC-2417');  Exit = 1; Expect = 'Card not recognised.' }
    )
}
