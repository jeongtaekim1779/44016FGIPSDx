import { CommonModule } from "@angular/common";
import { NgModule } from "@angular/core";

import { ARMP6CreateComponent } from "./arm-p6-create.component";
import { ARMP6CreateRoutingModule } from "./arm-p6-create.routing.module";
import { InputsModule } from "@progress/kendo-angular-inputs";
import { LabelModule } from "@progress/kendo-angular-label";
import { GridModule, ExcelModule } from "@progress/kendo-angular-grid";
import { ButtonsModule } from "@progress/kendo-angular-buttons";
/**
 * Import the modules that are used for the AreaExampleComponent
 *
 */
@NgModule({
  imports: [ARMP6CreateRoutingModule, CommonModule, LabelModule, InputsModule, GridModule, ExcelModule, ButtonsModule ],
  declarations: [ARMP6CreateComponent]
})
export class ARMP6CreateModule {}
