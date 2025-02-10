using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Data
{
    public class FGIP_TAG_COMPLETENESS_SUMMARY
    {
        [Key] public string? SUMMARY_DATE { get; set; }
        [Key] public string? CONFIG { get; set; }
        [Key] public string? DISCIPLINE { get; set; }
        [Key] public string? CLASS_NAME { get; set; }
        public int? COMPLETENESS_COUNT { get; set; }
        public int? TOTAL_COUNT { get; set; }
    }
}
