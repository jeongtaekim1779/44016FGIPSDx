import { NgModule } from "@angular/core";

import { ErrorPageComponent } from "./error-page.component";
import { ErrorPageRoutingModule } from "./error-page.routing.module";

/**
 * Import the modules that are used for the ErrorPageComponent
 *
 */
@NgModule({
  imports: [ErrorPageRoutingModule],
  declarations: [ErrorPageComponent]
})
export class ErrorPageModule {}
