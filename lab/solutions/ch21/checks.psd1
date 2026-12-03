# SPOILERS: Chapter 21 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. "{keygen}" in Input is replaced by the output of
# the Keygen script (in this folder) run with KeygenArgs; the check is skipped if Python is missing.
@{
    Checks = @(
        @{ Name = 'ex4 auditor code 5744740C';   Program = 'ex4'; Input = @('5744740C');     Exit = 0; Expect = 'Vault door open.' }
        @{ Name = 'ex4 code with 0x prefix';     Program = 'ex4'; Input = @('0x5744740c');   Exit = 0; Expect = 'Vault door open.' }
        @{ Name = 'ex4 vault bit already set';   Program = 'ex4'; Input = @('5744741C');     Exit = 1; Expect = 'Access denied.' }
        @{ Name = 'ex4 manager with the bits';   Program = 'ex4'; Input = @('5744731C');     Exit = 1; Expect = 'Access denied.' }
        @{ Name = 'ex4 temporary badge';         Program = 'ex4'; Input = @('5744748C');     Exit = 1; Expect = "can't open the vault" }
        @{ Name = 'ex4 no night bit';            Program = 'ex4'; Input = @('57447414');     Exit = 1; Expect = 'day shift' }
        @{ Name = 'ex4 level out of range';      Program = 'ex4'; Input = @('5744750C');     Exit = 1; Expect = 'Invalid badge.' }
        @{ Name = 'ex4 wrong site tag';          Program = 'ex4'; Input = @('4457740C');     Exit = 1; Expect = 'Invalid badge.' }
        @{ Name = 'checkpoint lead 1211, 132 kg';      Program = 'checkpoint'; Input = @('1211', '132'); Exit = 0; Expect = 'Truck sealed: vases first.' }
        @{ Name = 'checkpoint table order, not list';  Program = 'checkpoint'; Input = @('1201', '132'); Exit = 1; Expect = 'Seal rejected.' }
        @{ Name = 'checkpoint holds never cleared';    Program = 'checkpoint'; Input = @('1211', '64');  Exit = 1; Expect = 'Seal rejected.' }
        @{ Name = 'checkpoint heavy fragile not held'; Program = 'checkpoint'; Input = @('1211', '167'); Exit = 1; Expect = 'Seal rejected.' }
        @{ Name = 'checkpoint 30 kg read as heavy';    Program = 'checkpoint'; Input = @('1209', '102'); Exit = 1; Expect = 'Seal rejected.' }
        @{ Name = 'checkpoint crate count';           Program = 'checkpoint'; Input = @('1', '1');      Exit = 1; Expect = 'Truck east: 5 crates loaded.' }
        @{ Name = 'smartlock fob D7250011';      Program = 'smartlock'; Input = @('D7250011');   Exit = 0; Expect = 'Front door unlocked.' }
        @{ Name = 'smartlock fob with 0x prefix'; Program = 'smartlock'; Input = @('0xd7250011'); Exit = 0; Expect = 'Front door unlocked.' }
        @{ Name = 'smartlock pet door not undone'; Program = 'smartlock'; Input = @('D7250211');  Exit = 1; Expect = 'expects a different set of permissions' }
        @{ Name = 'smartlock away mode';         Program = 'smartlock'; Input = @('D7150011');   Exit = 1; Expect = 'only takes fobs in night mode' }
        @{ Name = 'smartlock slot not enrolled'; Program = 'smartlock'; Input = @('D7240011');   Exit = 1; Expect = 'no fob enrolled' }
        @{ Name = 'smartlock tamper bit';        Program = 'smartlock'; Input = @('D7258011');   Exit = 1; Expect = 'Tamper alarm.' }
        @{ Name = 'smartlock guest bit set';     Program = 'smartlock'; Input = @('D7250015');   Exit = 1; Expect = 'Access denied.' }
        @{ Name = 'smartlock wrong door';        Program = 'smartlock'; Input = @('C7250011');   Exit = 1; Expect = 'Unknown fob.' }
        @{ Name = 'smartlock mode out of range'; Program = 'smartlock'; Input = @('D7450011');   Exit = 1; Expect = 'Unknown fob.' }
        @{ Name = 'comics showcase 1212 at 2295'; Program = 'comics'; Input = @('1212', '2295'); Exit = 0; Expect = 'Showcase approved: Night Lantern #1 at 2295 credits.' }
        @{ Name = 'comics torn issue';           Program = 'comics'; Input = @('1203', '5850'); Exit = 1; Expect = 'Appraisal rejected.' }
        @{ Name = 'comics variant bonus missed'; Program = 'comics'; Input = @('1212', '1530'); Exit = 1; Expect = 'Appraisal rejected.' }
        @{ Name = 'comics slabbed runner-up';    Program = 'comics'; Input = @('1206', '1200'); Exit = 1; Expect = 'Appraisal rejected.' }
    )
}
