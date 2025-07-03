using ARMCustomAPI.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ARMCustomAPI.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class VIReportObjectController : ControllerBase
    {
        private readonly ILogger<VIReportObjectController> _logger;
        private readonly IConfiguration _configuration;
        private readonly ApplicationDbContext _dbContext;

        public VIReportObjectController(ILogger<VIReportObjectController> logger, IConfiguration configuration, ApplicationDbContext dbContext)
        {
            _logger = logger;
            _configuration = configuration;
            _dbContext = dbContext;
        }

        [Authorize]
        [HttpGet("{objDefUid}")]
        public async Task<IActionResult> GetByObjDefUid(string objDefUid)
        {
            if (HttpContext.Request.Headers.TryGetValue("spfconfiguid", out var spfConfigUid))
            {
                string configUid = spfConfigUid.ToString();
                _logger.LogInformation($"Received spfconfiguid header: {configUid}");

                var terminationDate = "9999/12/31-23:59:59:999";
                if (objDefUid.Equals("ARMCWP"))
                {
                    var result = await (from data in _dbContext.DATAOBJ
                                         join prop in _dbContext.DATAOBJPR
                                             on data.OBID equals prop.OBJOBID
                                         where data.OBJDEFUID == objDefUid
                                               && data.CONFIG == configUid
                                               && data.TERMINATIONDATE == terminationDate
                                               && prop.PROPERTYDEFUID == "ARMCWPConstructionStatus"
                                               && prop.TERMINATIONDATE == terminationDate
                                         select new
                                         {
                                             data.OBID,
                                             data.OBJUID,
                                             data.OBJNAME,
                                             ARMCWPConstructionStatus = prop.STRVALUE
                                         })
                                     .ToListAsync();
                    return Ok(result);
                }
                else if (objDefUid.Equals("ARMProcurement"))
                {
                    var result = await (from data in _dbContext.DATAOBJ
                                         join prop in _dbContext.DATAOBJPR
                                             on data.OBID equals prop.OBJOBID
                                         where data.OBJDEFUID == objDefUid
                                               && data.CONFIG == configUid
                                               && data.TERMINATIONDATE == terminationDate
                                               && prop.PROPERTYDEFUID == "ARMProcurementActualStatus"
                                               && prop.TERMINATIONDATE == terminationDate
                                         select new
                                         {
                                             data.OBID,
                                             data.OBJUID,
                                             data.OBJNAME,
                                             ARMProcurementActualStatus = prop.STRVALUE
                                         })
                                     .ToListAsync();
                    return Ok(result);
                }
                else
                {
                    var result = await _dbContext.DATAOBJ
                    .Where(d => d.OBJDEFUID == objDefUid && d.TERMINATIONDATE == terminationDate && d.CONFIG == configUid)
                    .Select(d => new
                    {
                        d.OBID,
                        d.OBJUID,
                        d.OBJNAME
                    })
                    .ToListAsync();
                    return Ok(result);
                }                
            }
            else
            {
                _logger.LogWarning("spfconfiguid header is missing");
                return BadRequest("Missing required header: spfconfiguid");
            }
        }

        [Authorize]
        [HttpGet("{objDefUid}/{propertyDefUid}")]
        public async Task<IActionResult> GetDataObjsByJoin(string objDefUid, string propertyDefUid)
        {
            if (HttpContext.Request.Headers.TryGetValue("spfconfiguid", out var spfConfigUid))
            {
                string configUid = spfConfigUid.ToString();
                _logger.LogInformation($"Received spfconfiguid header: {configUid}");

                var terminationDate = "9999/12/31-23:59:59:999";

                var results = await (from data in _dbContext.DATAOBJ
                                     join prop in _dbContext.DATAOBJPR
                                         on data.OBID equals prop.OBJOBID
                                     where data.OBJDEFUID == objDefUid
                                           && data.CONFIG == configUid
                                           && data.TERMINATIONDATE == terminationDate
                                           && prop.PROPERTYDEFUID == propertyDefUid
                                           && prop.TERMINATIONDATE == terminationDate
                                     select new
                                     {
                                         data.OBID,
                                         data.OBJUID,
                                         data.OBJNAME,
                                         prop.PROPERTYDEFUID,
                                         prop.STRVALUE
                                     })
                                     .ToListAsync();

                return Ok(results);
            }
            else
            {
                _logger.LogWarning("spfconfiguid header is missing");
                return BadRequest("Missing required header: spfconfiguid");
            }            
        }
    }
}
