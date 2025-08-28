using ARMCustomAPI.Data;
using ARMCustomAPI.Data._5D;
using ARMCustomAPI.Services;
using ARMCustomAPI.Services._5D;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class Mechanical5DDetailsController : ControllerBase
    {
        private readonly ILogger<Mechanical5DDetailsController> _logger;
        private readonly Mechanical5DDataService _mechanicalDataService;

        public Mechanical5DDetailsController(ILogger<Mechanical5DDetailsController> logger, Mechanical5DDataService mechanicalDataService)
        {
            _logger = logger;
            _mechanicalDataService = mechanicalDataService;
        }

        [AllowAnonymous]
        [HttpGet("chart")]
        public async Task<ActionResult<List<FGIP_5D_CHART>>> GetMechanicalChartData(string config, string discipline)
        {
            var data = await _mechanicalDataService.Get5DMechanicalChartDataByConfigAndDiscipline(config, discipline);
            return Ok(data);
        }

        [AllowAnonymous]
        [HttpGet]
        public async Task<ActionResult<List<FGIP_5D_MECHANICAL>>> GetAllData(string config)
        {
            var data = await _mechanicalDataService.Get5DMechanicalData(config);
            return Ok(data);
        }

        [AllowAnonymous]
        [HttpGet("{config}/{category}")]
        public async Task<ActionResult<List<FGIP_5D_MECHANICAL>>> GetDataByConfigAndCategory(string config, string category)
        {
            if (string.IsNullOrEmpty(config) || string.IsNullOrEmpty(category))
            {
                return BadRequest("Config and Category parameters are required.");
            }

            var data = await _mechanicalDataService.Get5DMechanicalDataByConfigAndCategory(config, category);
            return Ok(data);
        }

        [AllowAnonymous]
        [HttpGet("paged")]
        public async Task<ActionResult<List<FGIP_5D_MECHANICAL>>> GetAllPagingData(string config, int pageNumber = 1, int pageSize = 100)
        {
            if (pageNumber <= 0) pageNumber = 1;
            if (pageSize <= 0) pageSize = 100;

            var data = await _mechanicalDataService.Get5DMechanicalData(config);

            // Calculate the total number of items to skip
            var skip = (pageNumber - 1) * pageSize;

            // Use LINQ to skip the appropriate number of items and take the page size
            var pagedData = data.Skip(skip).Take(pageSize).ToList();

            // Optionally, you can include additional metadata in the response, such as total count
            var totalItems = data.Count();
            var totalPages = (int)Math.Ceiling(totalItems / (double)pageSize);

            // Return the paged data along with metadata
            var response = new
            {
                TotalItems = totalItems,
                PageNumber = pageNumber,
                PageSize = pageSize,
                TotalPages = totalPages,
                Data = pagedData
            };

            return Ok(response);
        }
    }
}
