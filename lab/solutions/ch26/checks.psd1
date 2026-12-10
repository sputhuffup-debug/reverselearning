# SPOILERS: Chapter 26 answers, used by tests/Test-Kit.ps1 to check each built program.
#
# Each check runs <Program>.exe from the chapter's build folder with Input on stdin, and passes when the
# exit code is Exit and the output contains Expect. Each program's DLL is built into the same folder.
@{
    Checks = @(
        @{ Name = 'ex1 door LWHSDO, seal 7342';         Program = 'ex1'; Input = @('LWHSDO', '7342'); Exit = 0; Expect = 'Vault open and sealed.' }
        @{ Name = 'ex1 prints the DLL''s vault name';   Program = 'ex1'; Input = @('x');              Exit = 1; Expect = 'North Quay vault' }
        @{ Name = 'ex1 table before DllMain';           Program = 'ex1'; Input = @('AAAAAA');         Exit = 1; Expect = 'Wrong door code.' }
        @{ Name = 'ex1 amber seal';                     Program = 'ex1'; Input = @('LWHSDO', '1207'); Exit = 1; Expect = 'Wrong seal.' }
        @{ Name = 'ex1 ivory seal';                     Program = 'ex1'; Input = @('LWHSDO', '5116'); Exit = 1; Expect = 'Wrong seal.' }
        @{ Name = 'greenhouse nutrient code 653';       Program = 'greenhouse'; Input = @('653'); Exit = 0; Expect = 'Nutrient mix accepted: dosing pump on.' }
        @{ Name = 'greenhouse light plan instead';      Program = 'greenhouse'; Input = @('781'); Exit = 1; Expect = 'Wrong nutrient code.' }
        @{ Name = 'greenhouse prints the water plan';   Program = 'greenhouse'; Input = @('0');   Exit = 1; Expect = 'Watering plan: 586 litres.' }
        @{ Name = 'radio frequency 1019';               Program = 'radio'; Input = @('1019'); Exit = 0; Expect = 'On air: night shift started.' }
        @{ Name = 'radio legacy tuner value';           Program = 'radio'; Input = @('1012'); Exit = 1; Expect = 'Off frequency: dead air.' }
        @{ Name = 'radio wrong band';                   Program = 'radio'; Input = @('1054'); Exit = 1; Expect = 'Off frequency: dead air.' }
    )
}
