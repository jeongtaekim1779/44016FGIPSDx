using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Data
{
    public class FGIP_CONSISTENCY_TAG_DETAILS
    {
        [Key]
        public string? OBID { get; set; } 
        public string? UID { get; set; }
        public string? NAME { get; set; }
        public string? CONFIG { get; set; }
        public string? DISCIPLINE { get; set; }
        public string? SPID_YN { get; set; }
        public string? S3D_YN { get; set; }
        public string? EXT_YN { get; set; }
        public string? IGNORE_YN { get; set; }
        public string? IGNORE_COMMENT { get; set; }
    }
}
